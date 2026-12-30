using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideSound
    {
        private const string Rework = "Music/Rework/";
        private const float ScoreGain = .36f;
        private const float BorderDelay = 2.4f;
        private enum Score { Camp, Isles, City, Sea, Harbor, Forest, River, Ridge }
        private static readonly string[] Paths = {
            Rework+"loop_pier", Rework+"loop_isles", Rework+"loop_city", Rework+"loop_sea",
            "Music/tide", Rework+"loop_forest", Rework+"loop_river", Rework+"loop_ridge"
        };
        private readonly Bed[] shores = new Bed[2];
        private int current = -1;
        private Score playing;
        private Score pending;
        private float waiting;
        private AudioSource battleLead;
        private AudioSource battlePulse;
        private bool battlePlaying;
        private float battleLevel;
        private float pulseLevel;
        private float combatHold;
        private float combatAge;
        private AudioSource bossLead;
        private bool champion;
        private float bossLevel;
        private float bossHold;
        private int gateHint=-1;
        private float gateLevel;
        private readonly AudioClip[] gateScores = new AudioClip[3];

        // Retain only the three neighboring loops for the gate street.
        // Reuse the existing crossfade source, including its playback head.
        public void Approach(int door,float proximity)
        {
            gateHint=(uint)door<3 && shore==Shore.Pier ? door : -1;
            gateLevel=gateHint<0?0:Mathf.SmoothStep(0,.30f,Unit(proximity));
        }
        private float PreviewGain(bool inBattle)
        {
            if (current<0 || inBattle || menuOpen || shore!=Shore.Pier ||
                playing!=Score.Harbor || gateHint<0 || gateLevel<.005f || musicVolume<=0) return 0;
            var bed=shores[1-current];
            var track=gateScores[gateHint];
            if(!track)return 0;
            if(bed.source.clip!=track || !bed.source.isPlaying)
            {
                if (bed.level>.015f) return 0; // finish the preceding fade first
                bed.source.Stop();
                bed.level=bed.source.volume=0;
                bed.source.clip=track;
                bed.source.Play();
            }
            return gateLevel;
        }

        public void Boss(bool active) => champion=active;

        private void LoadScore()
        {
            for (int i = 0; i < shores.Length; i++)
                shores[i] = new Bed { source = Source(true) };
            battleLead = Source(true);
            battleLead.clip = Clip(Rework + "loop_battle");
            battlePulse = Source(true);
            battlePulse.clip = Clip(Rework + "loop_pressure");
            bossLead = Source(true);
            bossLead.clip = Clip(Rework+"loop_boss");
            for(int i=0;i<gateScores.Length;i++)gateScores[i]=Clip(Paths[i+1]);
        }

        // Match the actual district label from ScanValley, including overlapping landmarks.
        private static Score RegionScore(Shore area, string district)
        {
            switch (area)
            {
                case Shore.Isles: return Score.Isles;
                case Shore.City: return Score.City;
                case Shore.Sea: return Score.Sea;
            }
            switch (district)
            {
                case "晾潮埠": return Score.Harbor;
                case "苔林北桥": case "奶花苔林": case "苔色门廊":
                case "金盏草甸": case "南风草甸": case "飞信花径": return Score.Forest;
                case "水帘邮局": case "水车磨坊": case "暖汤埠":
                case FrostLanding.Place: case "玄月湖岸": case "蓝瓷窑": return Score.River;
                case HillMarket.Place: case "东岭栈道": case "东岭环线": case "霜冠山麓": case "紫夜关":
                case "听星台": case "裁缝山": case "星灯山": case "花钟东坡": return Score.Ridge;
                default: return Score.Camp;
            }
        }

        // Portal arrivals switch at once. A brief crossing of a Voronoi edge in
        // the valley must not start the same two songs over and over.
        private void ResetDistrict()
        {
            waiting = 0f;
            combatHold = 0f;champion=false;bossHold=0;
            Approach(-1,0);
        }

        private void BeginScore() => SelectScore(RegionScore(shore, null));

        // Saved positions and landings are discontinuities, never border jitter.
        public void LandMusic(string district)
        {
            if (started && isActiveAndEnabled) SelectScore(RegionScore(shore, district));
        }

        private void SelectScore(Score next)
        {
            if (current >= 0 && next == playing && shores[current].source.isPlaying) return;
            int route=(int)next-1;
            var clip = (uint)route<3 ? gateScores[route] : Clip(Paths[(int)next]);
            if (!clip) { Debug.LogError("TIDE missing score " + next); return; }
            int index = current == 0 ? 1 : 0;
            var bed = shores[index];
            if (bed.source.clip != clip || !bed.source.isPlaying)
            {
                bed.source.Stop();
                bed.level = bed.source.volume = 0f;
                bed.source.clip = clip;
                bed.source.Play();
            }
            playing = pending = next;
            current = index;
            waiting = 0f;
        }

        private void EndScore()
        {
            current = -1;
            Approach(-1,0);
            foreach (var bed in shores)
            {
                bed.source.Stop();
                bed.source.clip = null;
                bed.level = bed.source.volume = 0f;
            }
            battleLead.Stop();
            bossLead.Stop();bossLevel=0;bossLead.volume=0;
            battlePulse.Stop();
            battlePlaying = false;
            waiting = battleLevel = pulseLevel = combatHold = combatAge = 0f;
        }

        private void TickScore(float dt, bool fighting, string district)
        {
            var desired = RegionScore(shore, district);
            if (desired == playing) waiting = 0f;
            else
            {
                if (pending != desired) { pending = desired; waiting = 0f; }
                waiting += dt;
                if (shore != Shore.Pier || playing == Score.Isles || playing == Score.City ||
                    playing == Score.Sea || waiting >= BorderDelay)
                    SelectScore(desired);
            }
            if (fighting) combatHold = .7f;
            else combatHold -= dt;
            bool engage = combatHold > 0f;
            if (engage)
            {
                combatAge += dt;
                if (!battlePlaying && battleLead.clip && battlePulse.clip)
                {
                    // The lead and pressure bakes share the same frames and clock.
                    double start = AudioSettings.dspTime + .075;
                    battleLead.PlayScheduled(start);
                    battlePulse.PlayScheduled(start);
                    battlePlaying = true;
                }
            }
            else combatAge = 0f;

            if (champion && fighting && bossLead.clip) bossHold=.72f;
            else bossHold-=dt;
            bool boss = engage && bossHold>0;
            if (boss && !bossLead.isPlaying) {bossLead.volume=0;bossLead.Play();}
            bossLevel=Ease(bossLevel,boss?1f:0f,dt,boss?2.8f:2.1f);
            if (!boss && bossLevel<Quiet && bossLead.isPlaying){bossLead.Stop();bossLevel=0;}
            float combat = engage && battlePlaying ? 1f : 0f;
            battleLevel = Ease(battleLevel, combat, dt, engage ? 1.8f : 1.05f);
            float pulse = combat * Mathf.SmoothStep(.18f, 1f, combatAge / 3.2f);
            pulseLevel = Ease(pulseLevel, pulse, dt, engage ? 2.2f : 1.6f);
            if (!engage && battlePlaying && battleLevel < Quiet && pulseLevel < Quiet)
            {
                battleLead.Stop();
                battlePulse.Stop();
                battlePlaying = false;
                battleLevel = pulseLevel = 0f;
            }

            float preview=PreviewGain(engage);
            for (int i = 0; i < shores.Length; i++)
            {
                var bed = shores[i];
                float target=i==current?1f-preview:preview;
                bed.level = Ease(bed.level, target, dt, preview>0?4.2f:1.6f);
                if (i != current && target<=0 && bed.level < Quiet && bed.source.clip)
                {
                    bed.source.Stop();
                    bed.source.clip = null;
                    bed.level = 0f;
                }
            }
        }

        private void ApplyScoreMix()
        {
            float gain = ScoreGain * musicVolume * musicMix;
            float normal = Mathf.Sqrt(1f-bossLevel);
            bossLead.volume = battleLevel * gain * Mathf.Sqrt(bossLevel);
            battleLead.volume = battleLevel * gain * normal;
            battlePulse.volume = pulseLevel * gain * .42f * normal;
            foreach (var bed in shores) bed.source.volume = bed.level * gain * (1f - battleLevel);
        }
    }
}
