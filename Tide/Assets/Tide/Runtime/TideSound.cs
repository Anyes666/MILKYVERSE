using UnityEngine;

namespace Milk.Tide
{
    [DisallowMultipleComponent]
    public sealed partial class TideSound : MonoBehaviour
    {
        private const int VoiceCount = 8;
        private const float EffectsBudget = .69f;
        private const float AlertReserve = .36f;
        private const float AmbienceGain = .15f;
        private const float Quiet = .001f;

        private enum Priority { Footstep, Movement, Action, Contact, Interface, Transition, Alert }

        private sealed class Voice
        {
            public AudioSource source;
            public Priority priority;
            public double ends;
            public float gain;
            public bool keepOnTravel;
            public bool cutWithSwing;
            public bool rehearsal;
        }

        private sealed class Bed
        {
            public AudioSource source;
            public float level;
        }

        private static readonly string[] Surfaces = { "wood", "grass", "tile", "shingle", "brook" };
        private static readonly string[] Atmospheres = { "pier", "isles", "city", "sea" };
        private static readonly float[] BedGains = { .12f, .13f, .10f, AmbienceGain };
        private readonly Voice[] voices = new Voice[VoiceCount];
        private readonly Bed[] beds = new Bed[2];
        private bool started;
        private bool menuOpen;
        private bool walking;
        private bool leftFoot;
        private Shore shore;
        private int activeBed = -1;
        private int footIndex;
        private float stepDistance;
        private float musicVolume = .8f;
        private float fxVolume = .85f;
        private float ambienceVolume = .4f;
        private float callVolume = .8f;
        private float musicMix = 1f;
        private double nextFoot;
        private int stepSurface;
        // The ground probe already performed by locomotion distinguishes the
        // valley's mesh terrain from its walkable wooden structures.
        private int splashIndex;
        public void SplashFoot(float speed)
        {
            // The same fixed step creates the wave and cue, even when one
            // display frame contains several steps. No dry heel underneath.
            if (!started || menuOpen) return;
            walking=false;
            nextFoot=Time.unscaledTimeAsDouble+.135;
            float strength=Mathf.InverseLerp(1.4f,6f,speed);
            Play(steps[4,splashIndex],Mathf.Lerp(.16f,.25f,strength),
                 Mathf.Lerp(.94f,1.07f,strength),Priority.Footstep,pan:leftFoot?-.15f:.15f);
            splashIndex=(splashIndex+1)%steps.GetLength(1);
            leftFoot=!leftFoot;
        }
        public void Footing(bool outdoor, bool shallow)
        {
            stepSurface = shallow ? 4 : (shore == Shore.Pier && outdoor ? 1 : (int)shore);
        }
        private double duckUntil;

        private void Awake()
        {
            LoadScore();
            for (int i = 0; i < beds.Length; i++)
                beds[i] = new Bed { source = Source(true) };
            for (int i = 0; i < voices.Length; i++)
                voices[i] = new Voice { source = Source(false) };
            LoadEffects();
        }

        private AudioSource Source(bool loop)
        {
            var source = gameObject.AddComponent<AudioSource>();
            source.playOnAwake = false;
            source.spatialBlend = 0f;
            source.dopplerLevel = 0f;
            source.loop = loop;
            source.volume = 0f;
            return source;
        }

        // The entry click or tap calls this directly so web audio follows the user's gesture.
        public void StartMusic()
        {
            started = true;
            if (isActiveAndEnabled) StartBeds();
        }

        private void StartBeds()
        {
            BeginScore();
            ApplyMix(Time.unscaledTimeAsDouble);
            if (activeBed < 0) SelectBed(shore);
        }

        private void OnEnable()
        {
            if (started) StartBeds();
        }

        private void OnDisable()
        {
            StopChannels();
        }

        public void StopForTravel()
        {
            started = false;
            StopChannels();
        }

        private void StopChannels()
        {
            EndScore();
            foreach (var bed in beds)
            {
                if (bed == null) continue;
                bed.source.Stop();
                bed.level = 0f;
            }
            activeBed = -1;
            ClearStage(true);
        }

        public void Volumes(float music, float fx, float ambience, float calls = .8f)
        {
            musicVolume = Unit(music);
            fxVolume = Unit(fx);
            ambienceVolume = Unit(ambience);
            callVolume = Unit(calls);
            ApplyMix(Time.unscaledTimeAsDouble);
        }

        public void Enter(Shore area)
        {
            if ((uint)area >= Atmospheres.Length) area = Shore.Pier;
            ClearStage(false);
            if (shore != area) ResetDistrict();
            shore = area;
            stepSurface = (int)area;
            if (started && isActiveAndEnabled) SelectBed(shore);
        }

        private void SelectBed(Shore area)
        {
            int index = (int)area;
            var clip = Clip("Sound/Passes/amb_" + Atmospheres[index]);
            if (!clip) return;
            if (activeBed >= 0 && beds[activeBed].source.clip == clip) return;

            // Select an already fading copy on a rapid return so its phase and level survive.
            int next = activeBed == 0 ? 1 : 0;
            var bed = beds[next];
            if (bed.source.clip != clip || !bed.source.isPlaying)
            {
                bed.source.Stop();
                bed.level = 0f;
                bed.source.clip = clip;
                bed.source.volume = 0f;
                bed.source.Play();
            }
            activeBed = next;
        }

        public void Tick(float dt, float speed, bool grounded, bool inFight, bool inMenu, string district = null)
        {
            float elapsed = Mathf.Clamp(float.IsNaN(dt) ? 0f : dt, 0f, .25f);
            double now = Time.unscaledTimeAsDouble;
            if (inMenu && !menuOpen) ClearStage(false);
            menuOpen = inMenu;

            float targetMusic = inMenu ? .63f : 1f;
            if (now < duckUntil) targetMusic *= .56f;
            else if (now < spokenUntil && callVolume > 0) targetMusic *= .77f;
            musicMix = Ease(musicMix, targetMusic, elapsed, targetMusic < musicMix ? 12f : 3f);
            if (started) TickScore(elapsed, inFight && !inMenu, district);
            float targetBed = BedGains[(int)shore] * (inMenu ? .44f : inFight ? .66f : 1f);
            for (int i = 0; i < beds.Length; i++)
            {
                var bed = beds[i];
                bed.level = Ease(bed.level, i == activeBed ? targetBed : 0f, elapsed, 3.8f);
                if (i != activeBed && bed.level < Quiet && bed.source.isPlaying)
                {
                    bed.level = 0f;
                    bed.source.Stop();
                }
            }
            ApplyMix(now);
            if (!started) return;
            if (inMenu) return;
            TickSteps(now, elapsed, speed, grounded);
        }

        private void TickSteps(double now, float elapsed, float speed, bool grounded)
        {
            speed = float.IsNaN(speed) ? 0f : Mathf.Clamp(speed, 0f, 20f);
            if (!grounded || speed < .32f || stepSurface==4)
            {
                walking = false;
                return;
            }
            if (!walking)
            {
                walking = true;
                stepDistance = .18f;
            }
            stepDistance -= speed * elapsed;
            if (stepDistance <= 0f && now >= nextFoot)
            {
                float carry = -stepDistance;
                Step(now, speed);
                stepDistance -= Mathf.Min(carry, stepDistance * .60f);
            }
        }

        private void Step(double now, float speed)
        {
            float pace = Mathf.InverseLerp(1.2f, 10f, speed);
            stepDistance = Mathf.Lerp(.72f, 2.3f, pace);
            if (now < nextFoot) return;
            nextFoot = now + (speed > 7f ? .16 : .20);
            int surface = stepSurface;
            var clip = steps[surface, footIndex];
            footIndex = (footIndex + 1) % steps.GetLength(1);
            leftFoot = !leftFoot;
            Play(clip, Mathf.Lerp(.13f, .23f, pace), Mathf.Lerp(.94f, 1.08f, pace),
                Priority.Footstep, pan: leftFoot ? -.13f : .13f);
        }

        private void ClearStage(bool includeInterface)
        {
            nextFoot = 0;
            walking = false;
            nextImpactDuck = 0;
            lastContact = double.NegativeInfinity;
            nextCue.Clear();
            readyMove = -1;
            StopCall();
            if (includeInterface) duckUntil = 0;
            foreach (var voice in voices)
            {
                if (voice == null || (!includeInterface && voice.keepOnTravel)) continue;
                StopVoice(voice);
            }
        }

        private static void StopVoice(Voice voice)
        {
            voice.source.Stop();
            voice.source.clip = null;
            voice.ends = 0;
            voice.gain = 0f;
        }

        private void Play(AudioClip clip, float gain, float pitch, Priority priority, bool keepOnTravel = false,
            float pan = 0f, bool cutWithSwing = false, bool rehearsal = false)
        {
            if (!started || !isActiveAndEnabled || fxVolume <= 0f || !clip) return;
            double now = Time.unscaledTimeAsDouble;
            Voice choice = null;
            foreach (var candidate in voices)
            {
                if (candidate.ends <= now)
                {
                    choice = candidate;
                    break;
                }
                if (candidate.priority > priority) continue;
                if (choice == null || candidate.priority < choice.priority ||
                    (candidate.priority == choice.priority && candidate.ends < choice.ends))
                    choice = candidate;
            }
            if (choice == null) return;
            choice.source.Stop();
            choice.source.clip = clip;
            choice.source.pitch = pitch;
            choice.source.panStereo = Mathf.Clamp(pan, -.8f, .8f);
            choice.priority = priority;
            choice.keepOnTravel = keepOnTravel;
            choice.cutWithSwing = cutWithSwing;
            choice.rehearsal = rehearsal;
            choice.ends = now + (clip.length / pitch);
            choice.gain = gain;
            ApplyMix(now);
            choice.source.Play();
        }

        private void ApplyMix(double now)
        {
            float actions = 0f;
            float alerts = 0f;
            foreach (var voice in voices)
            {
                if (voice == null || voice.ends <= now) continue;
                if (voice.priority == Priority.Alert) alerts += voice.gain;
                else actions += voice.gain;
            }
            float alertBudget = Mathf.Min(EffectsBudget, Mathf.Max(AlertReserve, EffectsBudget - actions));
            float alertGain = Mathf.Min(alerts, alertBudget);
            float actionBudget = EffectsBudget - alertGain;
            float alertScale = fxVolume * alertBudget / Mathf.Max(alertBudget, alerts);
            if (callSource) callSource.volume = callGain * callVolume;
            float actionScale = fxVolume * (now < spokenUntil ? 1f - .17f * callVolume : 1f) * actionBudget / Mathf.Max(Quiet, Mathf.Max(actionBudget, actions));
            foreach (var voice in voices)
                if (voice != null && voice.ends > now)
                    voice.source.volume = voice.gain * (voice.priority == Priority.Alert ? alertScale : actionScale);

            ApplyScoreMix();
            float bedSum = beds[0].level + beds[1].level;
            float bedScale = ambienceVolume * AmbienceGain / Mathf.Max(AmbienceGain, bedSum);
            foreach (var bed in beds) bed.source.volume = bed.level * bedScale;
        }

        private static AudioClip Clip(string path) => Resources.Load<AudioClip>(path);

        private static float Unit(float value) => float.IsNaN(value) ? 0f : Mathf.Clamp01(value);

        private static float Ease(float current, float target, float dt, float rate) =>
            Mathf.LerpUnclamped(current, target, 1f - Mathf.Exp(-rate * dt));
    }
}
