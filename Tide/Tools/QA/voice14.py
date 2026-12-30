"""Record 1.2.2 character calls, weapon sounds and wing motion from desktop WebGL."""

import argparse
import base64
import json
from pathlib import Path
import shutil
import subprocess
import time
import wave

from desktop import ROOT, Run, site, sync_playwright
from sound13 import TAP, Check, audio_db, encode, fingerprint, package_record, write_json


PROFILE_RATE = 12000
ACTORS = ('tide_petal', 'tide_hammer')
PROGRAM = ('mixed', 'effects', 'voice', 'muted')
SOURCE_MATCH_MIN = .73
SOURCE_MATCH_MARGIN = .09

# Keep a copy of the actual short AudioBuffer input for matching only. Mixing
# and the original destination are unchanged. This copy never enters a video.
ACTION_TAP = TAP.replace(
    "  const canvas =",
    """  const shortBuffers = new Map(), activeProfiles = new WeakMap();
  const nativeStop = AudioBufferSourceNode.prototype.stop;
  let probe = null;
  const canvas =""",
).replace(
    "  const now =",
    "  media.lifetimes = [];\n  const now =",
).replace(
    "    media.starts.push({at: now(),",
    """    const source = identify(this.buffer);
    if (source && source.seconds <= 5) {
      shortBuffers.set(source.id, this.buffer);
      if (!this.loop) {
        const duration = Math.min(source.seconds - (args[1] || 0), args[2] ?? Infinity);
        const clock = this.context.currentTime;
        const played = {
          id: source.id, tag: media.tag, at: now(), startClock: Math.max(clock, args[0] || 0),
          expectedSeconds: duration / Math.max(.001, this.playbackRate.value)
        };
        activeProfiles.set(this, played);
        media.lifetimes.push(played);
        this.addEventListener('ended', () => {
          played.endedClock = this.context.currentTime;
          played.endedAt = now();
        }, {once: true});
      }
    }
    media.starts.push({at: now(),""",
).replace(
    "  BaseAudioContext.prototype.decodeAudioData = function(...args) {",
    """  AudioBufferSourceNode.prototype.stop = function(...args) {
    const result = nativeStop.apply(this, args);
    const played = activeProfiles.get(this);
    if (played && !('endedClock' in played)) {
      played.stopClock = Math.max(this.context.currentTime, args[0] || 0);
    }
    return result;
  };
  BaseAudioContext.prototype.decodeAudioData = function(...args) {""",
).replace(
    "  window.qaSound = {\n    media,",
    """  window.qaSound = {
    media,
    profileIds() { return [...shortBuffers.keys()]; },
    profile(id) {
      const pcm = shortBuffers.get(id);
      const count = Math.floor(pcm.duration * 12000);
      const channels = Array.from({length: pcm.numberOfChannels}, (_, i) => pcm.getChannelData(i));
      const sample = new Int16Array(count);
      for (let i = 0; i < count; i++) {
        const j = Math.floor(i * pcm.sampleRate / 12000);
        let sum = 0;
        for (const channel of channels) sum += channel[j];
        sample[i] = Math.round(32767 * Math.max(-1, Math.min(1, sum / channels.length)));
      }
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(new Blob([sample.buffer], {type: 'application/octet-stream'}));
      });
    },
    listen() {
      const values = [];
      if (probe) throw Error('One active sound probe is allowed');
      const stream = setInterval(() => values.push(this.read()), 23);
      probe = {values, stream};
    },
    listened() {
      const {values, stream} = probe;
      clearInterval(stream);
      probe = null;
      return values;
    },""",
)


def audio_masters(assets):
    import numpy as np

    library = []
    for area, files in (
        ('voice', sorted((assets / 'Calls').glob('*.wav'))),
        ('effects', sorted((assets / 'Sound').glob('*.wav'))),
        ('signature', sorted(p for p in (assets / 'Music/Rework').glob('*.wav') if not p.name.startswith('loop_'))),
    ):
        assert files, area
        for path in files:
            with wave.open(str(path), 'rb') as item:
                rate, count, channels = item.getframerate(), item.getnframes(), item.getnchannels()
                assert item.getsampwidth() == 2, path
                sample = np.frombuffer(item.readframes(count), dtype='<i2').reshape(-1, channels)
                index = np.arange(int(count / rate * PROFILE_RATE)) * rate / PROFILE_RATE
                sample = np.mean(sample[index.astype(int)], axis=1)
            library.append((path, area, count / rate, sample))
    return library


def match_profiles(graph, profiles, assets):
    import numpy as np
    from scipy import signal

    passband = signal.butter(4, 3600, 'lowpass', fs=PROFILE_RATE, output='sos')

    def normalize(sample):
        sample = signal.sosfiltfilt(passband, sample)
        sample -= np.mean(sample)
        return sample, float(np.linalg.norm(sample))

    library = [(path, area, seconds, *normalize(reference))
               for path, area, seconds, reference in audio_masters(assets)]
    unique = {row['buffer']['id']: row['buffer'] for row in graph['starts'] if row['buffer']}
    points = {}
    for key, pcm in profiles.items():
        observed, observed_norm = normalize(np.frombuffer(pcm, dtype='<i2').astype(np.float64))
        length = unique[key]['seconds']
        candidates = []
        for path, area, duration, reference, reference_norm in library:
            if abs(length - duration) > .07:
                continue
            magnitude = observed_norm * reference_norm
            if not magnitude:
                continue
            corr = signal.correlate(observed, reference, method='fft')
            center = len(reference) - 1
            lag_range = round(.055 * PROFILE_RATE)
            neighborhood = corr[max(0, center - lag_range):center + lag_range + 1]
            lag = int(np.argmax(neighborhood)) - min(lag_range, center)
            candidates.append((float(np.max(neighborhood)) / magnitude, path, area, duration, lag))
        if not candidates:
            continue
        candidates.sort(key=lambda item: item[0], reverse=True)
        score, path, area, duration, shift = candidates[0]
        margin = score - candidates[1][0] if len(candidates) > 1 else 1.0
        if score >= SOURCE_MATCH_MIN and margin >= SOURCE_MATCH_MARGIN:
            points[key] = dict(
                asset=path.relative_to(assets).as_posix(), kind=area, motherSeconds=round(duration, 4),
                browserSeconds=round(length, 4), correlation=round(score, 4), margin=round(margin, 4),
                alignmentMs=round(1000 * shift / PROFILE_RATE, 2), sha256=fingerprint(path),
            )
    return points


def verify_actions(evidence, matches, target, realistic_heavy):
    actions = {}
    cutoffs = {tag: data['samples'][-1]['at'] + .035 for tag, data in evidence['levels'].items()}
    for row in evidence['audioGraph']['starts']:
        if row['context'] != 'running' or not row['buffer'] or row['buffer']['id'] not in matches:
            continue
        if row['tag'] in cutoffs and row['at'] > cutoffs[row['tag']]:
            continue
        match = matches[row['buffer']['id']]['asset']
        actions.setdefault(row['tag'], set()).add(match)
    write_json(target, {tag: sorted(names) for tag, names in actions.items()})

    def heard(tag):
        return actions.get(tag, set())

    def voices(tag):
        return {Path(path).stem for path in heard(tag) if path.startswith('Calls/')}

    for mix in ('mixed', 'voice'):
        for attack in ('normal', 'heavy'):
            tag = f'{mix}-{attack}'
            used = voices(tag)
            assert used and used <= {'tide_petal_a', 'tide_petal_b'}, (tag, used)
        assert voices(f'{mix}-normal') | voices(f'{mix}-heavy') == {'tide_petal_a', 'tide_petal_b'}, mix
        assert voices(f'{mix}-skill') == {'tide_petal_skill'}, heard(f'{mix}-skill')
    assert voices('second-actor-normal') in ({'tide_hammer_a'}, {'tide_hammer_b'}), heard('second-actor-normal')
    assert voices('second-actor-skill') == {'tide_hammer_skill'}, heard('second-actor-skill')
    for match in matches.values():
        if match['kind'] == 'voice' and Path(match['asset']).stem.endswith(('_a', '_b')):
            assert match['motherSeconds'] <= .65, match

    blade = {'Sound/sw_leaf.wav', 'Sound/rel_leaf.wav'}
    skill_blade = {'Music/Rework/petal_prepare.wav', 'Music/Rework/petal_release.wav'}
    for mix in ('mixed', 'effects'):
        normal, heavy, skill = (heard(mix + '-' + stage) for stage in ('normal', 'heavy', 'skill'))
        assert blade <= normal, (mix, normal)
        assert (blade if realistic_heavy else skill_blade) <= heavy, (mix, heavy)
        assert skill_blade <= skill, (mix, skill)
        if realistic_heavy:
            assert not ((normal | heavy) & skill_blade), (mix, normal, heavy)
    if realistic_heavy:
        hammer = {'Sound/sw_metal.wav', 'Sound/rel_metal.wav'}
        hammer_skill = {'Music/Rework/hammer_prepare.wav', 'Music/Rework/hammer_release.wav'}
        for stage in ('normal', 'heavy', 'skill'):
            tag = 'hammer-effects-' + stage
            found = heard(tag)
            assert not voices(tag), found
            assert (hammer_skill if stage == 'skill' else hammer) <= found, (tag, found)
            if stage != 'skill':
                assert not (found & hammer_skill), (tag, found)
    for stage in ('normal', 'heavy', 'skill'):
        assert not voices(f'effects-{stage}'), heard(f'effects-{stage}')
        assert not {asset for asset in heard(f'voice-{stage}') if not asset.startswith('Calls/')}, heard(f'voice-{stage}')
        assert not heard(f'muted-{stage}'), heard(f'muted-{stage}')
        assert evidence['levels'][f'muted-{stage}']['peakDbfs'] is None, evidence['levels'][f'muted-{stage}']
        for program in PROGRAM[:-1]:
            value = evidence['levels'][f'{program}-{stage}']['peakDbfs']
            assert value is not None and value > -55, (program, stage, value)
    assert {'Sound/cue_jump.wav', 'Sound/cue_land.wav'} <= heard('flight-jump'), heard('flight-jump')
    assert 'Sound/cue_glide.wav' not in heard('flight-jump'), heard('flight-jump')
    assert {'Sound/cue_glide.wav', 'Sound/cue_land.wav'} <= heard('flight-glide'), heard('flight-glide')


def verify_muted_recording(ffmpeg, path):
    import numpy as np

    result = subprocess.run([
        ffmpeg, '-v', 'error', '-xerror', '-i', str(path), '-map', '0:a:0',
        '-f', 'f32le', '-acodec', 'pcm_f32le', '-',
    ], check=True, capture_output=True)
    samples = np.frombuffer(result.stdout, dtype='<f4').reshape(-1, 2)
    peak = np.max(np.abs(samples), axis=0).tolist()
    assert max(peak) <= 1e-8, peak
    return dict(file=path.name, sampleRate=48000, seconds=round(len(samples) / 48000, 3),
                peakDbfs=[audio_db(level) for level in peak])


def verify_skill_tails(graph, matches, output):
    expected = {
        'effects-skill': 'Music/Rework/petal_release.wav',
        'hammer-effects-skill': 'Music/Rework/hammer_release.wav',
    }
    results = {}
    for stage, asset in expected.items():
        observed = []
        for note in graph['lifetimes']:
            match = matches.get(note['id'], {})
            if note['tag'] != stage or match.get('asset') != asset or not note.get('endedClock'):
                continue
            end = min(note['endedClock'], note.get('stopClock', note['endedClock']))
            elapsed = max(0, end - note['startClock'])
            scheduled = note['expectedSeconds']
            if scheduled > 0:
                observed.append(dict(asset=asset, expectedSeconds=round(scheduled, 4),
                                     elapsedSeconds=round(elapsed, 4), fraction=round(elapsed / scheduled, 4),
                                     endedNaturally='stopClock' not in note))
        results[stage] = observed
    write_json(output, results)
    for stage, observed in results.items():
        assert any(note['expectedSeconds'] > .85 and note['fraction'] >= .9 for note in observed), (stage, observed)


class VoiceCheck(Check):
    def __init__(self, tab, out, work, actors, realistic_heavy):
        self.tab, self.out, self.work, self.actors = tab, out, work, actors
        self.realistic_heavy = realistic_heavy
        self.run = Run(tab, out)
        self.clips, self.events = [], []
        self.levels, self.wing_timing = {}, []
        tab.add_init_script(ACTION_TAP)

    def read_profiles(self):
        return {
            key: base64.b64decode(
                self.tab.evaluate("key => qaSound.profile(key)", key).partition(',')[2], validate=True)
            for key in self.tab.evaluate("qaSound.profileIds()")
        }

    def settings(self, mode, sliders):
        r = self.run
        r.key('Escape')
        # 1440 × 810 UI with the 1360 × 770 base scale and no safe inset.
        for row, level in enumerate(sliders):
            r.click(round(391 + level * 63.12), round((209 + row * 49) * 810 / 770))
        r.snap(f'{mode}-settings', 190)
        r.key('Escape')
        self.tab.wait_for_timeout(550)

    def action(self, tag, key, after, photo=False):
        self.mark(tag)
        self.tab.evaluate("qaSound.listen()")
        self.run.key(key, 65)
        if photo:
            self.run.snap(tag, 110)
        self.tab.wait_for_timeout(after)
        values = self.tab.evaluate("qaSound.listened()")
        assert len(values) > 10, tag
        peak = audio_db(max(row['peak'] for row in values))
        self.levels[tag] = dict(peakDbfs=peak, samples=values)
        print(tag, peak, flush=True)

    def attacks(self, name, photos=False):
        self.start_clip(f'{name}-attacks')
        for action, key, settle in (('normal', 'j', 940), ('heavy', 'u', 1280), ('skill', 'e', 2330)):
            self.action(f'{name}-{action}', key, settle, photos)
        self.finish_clip(f'{name}-attacks')

    def tap_space(self, stage, wait_after):
        self.mark(stage)
        self.tab.keyboard.down('Space')
        self.tab.wait_for_timeout(42)
        self.tab.keyboard.up('Space')
        self.tab.wait_for_timeout(wait_after)

    def wing_photo(self, name):
        clock = self.tab.evaluate('performance.now()/1000')
        self.run.snap(name, 0)
        self.wing_timing.append(dict(photo=name, requestedAt=clock, storedAt=self.tab.evaluate('performance.now()/1000')))

    def wings(self):
        self.start_clip('wings-jump-glide-land')
        self.wing_photo('wings-00-standing')
        self.tap_space('flight-jump', 190)
        self.wing_photo('wings-01-jump-open')
        self.tab.wait_for_timeout(970)
        self.wing_photo('wings-02-jump-landed')
        self.tap_space('flight-before-glide', 175)
        self.tap_space('flight-glide', 280)
        self.wing_photo('wings-03-glide-open')
        self.tab.wait_for_timeout(1550)
        self.wing_photo('wings-04-glide-landed')
        self.tab.wait_for_timeout(400)
        self.finish_clip('wings-jump-glide-land')

    def play(self, url):
        r = self.run
        self.tab.goto(url + 'tide/?journey=2&tideMeasure=1', wait_until='domcontentloaded')
        r.waitfor('TIDE shore Pier', 170)
        r.snap('00-title', 500)
        r.key('Enter')
        r.key('F2')
        place = r.meter(timeout=15)
        assert abs(place['x'] + 497) < .2 and abs(place['z'] + 312) < .2, place
        r.key('3')
        place = r.meter(timeout=15)
        assert place['actor'] == self.actors[0], place
        r.snap('00-first-actor')
        self.attacks('mixed', photos=True)

        # Waiting through settings and the earlier strikes keeps E ready for
        # the next mode without altering combat state or cooldown.
        self.settings('effects', (0, 4, 0, 0))
        self.tab.wait_for_timeout(3500)
        self.attacks('effects')
        if self.realistic_heavy:
            r.key('1')
            place = r.meter(timeout=15)
            assert place['actor'] == self.actors[1], place
            self.attacks('hammer-effects', photos=True)
            r.key('3')
            place = r.meter(timeout=15)
            assert place['actor'] == self.actors[0], place
        self.settings('voice', (0, 0, 0, 4))
        self.tab.wait_for_timeout(3500)
        self.attacks('voice')

        r.key('1')
        place = r.meter(timeout=15)
        assert place['actor'] == self.actors[1], place
        r.snap('second-actor')
        self.start_clip('second-actor-voice')
        self.action('second-actor-normal', 'j', 1100)
        self.action('second-actor-skill', 'e', 2350, photo=True)
        self.finish_clip('second-actor-voice')

        self.settings('muted', (0, 0, 0, 0))
        self.tab.wait_for_timeout(3500)
        self.attacks('muted', photos=True)
        self.settings('restored', (3, 4, 2, 4))
        self.wings()
        assert not r.issues, r.issues[:3]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path, help='Unpacked game directory containing tide/')
    parser.add_argument('out', type=Path, help='New evidence directory')
    parser.add_argument('--package', type=Path, help='Verify the unpacked player against its ZIP')
    parser.add_argument('--assets', type=Path, default=ROOT / 'Tide/Assets/Resources')
    parser.add_argument('--work-dir', type=Path, default=ROOT / 'valley/node_modules/.tide/voice14/webqa')
    parser.add_argument('--realistic-heavy', action='store_true',
                        help='Expect ordinary weapon layers for both light and heavy attacks (1.2.3)')
    args = parser.parse_args()
    game = args.game.resolve()
    release = json.loads((game / 'tide/road.json').read_text(encoding='utf-8-sig'))['revision']
    package = package_record(game, args.package) if args.package else None
    args.out.mkdir(parents=True)
    work = args.work_dir / (args.out.name + '-' + str(time.time_ns()))
    work.mkdir(parents=True)
    assets = args.assets.resolve()
    roster = json.loads((assets / 'TideRoster.json').read_text(encoding='utf-8-sig'))['cards']
    actors = [next(i for i, actor in enumerate(roster) if actor['id'] == name) for name in ACTORS]
    evidence = dict(
        revision=release, package=package, journey=2, viewport=dict(width=1440, height=810),
        actors={actor: roster[slot]['display'] for actor, slot in zip(ACTORS, actors)},
        heavySound='ordinary weapon' if args.realistic_heavy else 'signature',
        controls='Fresh local Chrome context, real keyboard and mouse controls',
        profileMethod='Time-aligned waveform correlation at 12 kHz, low-pass at 3600 Hz, against WAV assets',
    )
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    profiles = {}
    with site(game) as url, sync_playwright() as chrome_api:
        chrome = chrome_api.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
        ])
        evidence['chrome'] = chrome.version
        tab = chrome.new_page(viewport=evidence['viewport'], device_scale_factor=1, locale='zh-CN')
        qa = VoiceCheck(tab, args.out, work, actors, args.realistic_heavy)
        try:
            qa.play(url)
            profiles = qa.read_profiles()
        except Exception:
            if not tab.is_closed():
                try:
                    qa.run.snap('error', 100)
                except Exception:
                    pass
            raise
        finally:
            events = [row for row in qa.run.events if 'TIDE ' in row[2] or row[1] == 'error' or 'Exception' in row[2]]
            write_json(args.out / 'console.json', events)
            write_json(args.out / 'readings.json', qa.run.readings)
            if not tab.is_closed():
                evidence['audioGraph'] = tab.evaluate('window.qaSound?.media || null')
            chrome.close()
            evidence.update(stages=qa.events, levels=qa.levels, wingTiming=qa.wing_timing, clips=qa.clips,
                            pageErrors=qa.run.issues)
            write_json(args.out / 'voice.json', evidence)
    assert not evidence['audioGraph']['decodeRejected'], evidence['audioGraph']['decodeRejected']
    profiles_dir = work / 'decode-profiles'
    profiles_dir.mkdir()
    for key, pcm in profiles.items():
        (profiles_dir / (key + '.pcm16')).write_bytes(pcm)
    matches = match_profiles(evidence['audioGraph'], profiles, assets)
    write_json(args.out / 'matched-sources.json', matches)
    for clip in evidence['clips']:
        name = clip['name']
        if name == 'muted-attacks':
            # The inherited encoder validates audible tracks. This recording's
            # original bytes retain the deliberate zero-output source.
            target = args.out / (name + '.webm')
            shutil.copyfile(work / target.name, target)
            clip.update(verify_muted_recording(ffmpeg, target))
        else:
            target = args.out / (name + '.mp4')
            clip.update(file=target.name, **encode(ffmpeg, work / (name + '.webm'), target))
        write_json(args.out / 'voice.json', evidence)
    verify_actions(evidence, matches, args.out / 'action-sources.json', args.realistic_heavy)
    if args.realistic_heavy:
        verify_skill_tails(evidence['audioGraph'], matches, args.out / 'skill-tails.json')
    print('DESKTOP VOICE PASS', evidence['revision'], evidence['chrome'], flush=True)


if __name__ == '__main__':
    main()
