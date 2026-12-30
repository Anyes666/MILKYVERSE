"""Capture actual desktop WebGL audio and keyboard/mouse gameplay from the unpacked game."""

import argparse
import base64
import hashlib
import json
import math
from pathlib import Path
import shutil
import statistics
import subprocess
import time
from zipfile import ZipFile

from desktop import ROOT, Run, site, sync_playwright


TAP = """(() => {
  const sinks = new Map(), branches = new WeakMap(), buffers = new WeakMap();
  const nativeConnect = AudioNode.prototype.connect;
  const nativeDisconnect = AudioNode.prototype.disconnect;
  const nativeStart = AudioBufferSourceNode.prototype.start;
  const nativeDecode = BaseAudioContext.prototype.decodeAudioData;
  const canvas = () => document.querySelector('canvas');
  const media = {tag: 'boot', starts: [], signatures: {}, decoded: 0, decodeRejected: 0};
  const now = () => performance.now() / 1000;
  AudioNode.prototype.connect = function(to, ...args) {
    const result = nativeConnect.call(this, to, ...args);
    if (!(to instanceof AudioDestinationNode) || branches.has(this)) return result;
    const ctx = this.context;
    if (!sinks.has(ctx)) {
      const capture = ctx.createMediaStreamDestination();
      const meter = ctx.createAnalyser();
      meter.fftSize = 2048;
      nativeConnect.call(meter, capture);
      sinks.set(ctx, {capture, meter, samples: new Float32Array(meter.fftSize)});
    }
    const {meter} = sinks.get(ctx);
    const output = args[0] || 0;
    nativeConnect.call(this, meter, output, 0);
    branches.set(this, {meter, output});
    return result;
  };
  AudioNode.prototype.disconnect = function(...args) {
    const result = nativeDisconnect.apply(this, args);
    const branch = branches.get(this);
    if (!branch) return result;
    if (!args.length || args[0] === branch.output) branches.delete(this);
    else if (args[0] instanceof AudioDestinationNode && (args.length < 2 || args[1] === branch.output)) {
      nativeDisconnect.call(this, branch.meter, branch.output, 0);
      branches.delete(this);
    }
    return result;
  };
  function identify(buffer) {
    if (!buffer) return null;
    if (!buffers.has(buffer)) {
      let hash = 2166136261;
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let i = 1; i < 193; i++) {
          hash = Math.imul(hash ^ Math.round(32767 * samples[Math.floor(i * samples.length / 193)]), 16777619);
        }
      }
      const id = (hash >>> 0).toString(16).padStart(8, '0');
      if (buffer.duration > 15 && buffer.numberOfChannels === 2 && !media.signatures[id]) {
        const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
        media.signatures[id] = Array.from({length: 120}, (_, i) => {
          const start = (i + 2) * buffer.length / 123 - .08 * buffer.sampleRate;
          let energy = 0;
          for (let step = 0; step < 150; step++) {
            const j = Math.floor(start + .16 * buffer.sampleRate * step / 150);
            energy += channels[0][j] ** 2 + channels[1][j] ** 2;
          }
          return Math.round(1000 * Math.log10(Math.max(energy / 300, 1e-8))) / 100;
        });
      }
      buffers.set(buffer, {id,
        seconds: buffer.duration, frames: buffer.length, rate: buffer.sampleRate,
        channels: buffer.numberOfChannels});
    }
    return buffers.get(buffer);
  }
  AudioBufferSourceNode.prototype.start = function(...args) {
    const result = nativeStart.apply(this, args);
    media.starts.push({at: now(), tag: media.tag, context: this.context.state,
      when: args[0] ?? 0, loop: this.loop, buffer: identify(this.buffer)});
    return result;
  };
  BaseAudioContext.prototype.decodeAudioData = function(...args) {
    const result = nativeDecode.apply(this, args);
    result.then(() => media.decoded++, () => media.decodeRejected++);
    return result;
  };
  function activeSink() {
    const active = [...sinks].filter(([ctx]) => ctx.state === 'running');
    if (active.length !== 1) throw Error('Expected one running Web Audio context, observed ' + active.length);
    return active[0][1];
  }
  window.qaSound = {
    media,
    read() {
      const {meter, samples} = activeSink();
      meter.getFloatTimeDomainData(samples);
      let sum = 0, peak = 0;
      for (const value of samples) {
        sum += value * value;
        peak = Math.max(peak, Math.abs(value));
      }
      return {at: now(), peak, rms: Math.sqrt(sum / samples.length)};
    },
    start(tag) {
      const {capture} = activeSink();
      const video = canvas().captureStream(30);
      const mixed = new MediaStream([...video.getVideoTracks(), ...capture.stream.getAudioTracks()]);
      const recorder = new MediaRecorder(mixed, {
        mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 3500000, audioBitsPerSecond: 160000
      });
      media.tag = tag;
      this.clip = {recorder, video, chunks: [], startedAt: now()};
      recorder.ondataavailable = event => this.clip.chunks.push(event.data);
      recorder.start(1000);
      return this.clip.startedAt;
    },
    stop() {
      const {recorder, video, chunks, startedAt} = this.clip;
      const endedAt = now();
      return new Promise((resolve, reject) => {
        recorder.onstop = () => {
          for (const track of video.getTracks()) track.stop();
          this.lastClip = new Blob(chunks, {type: recorder.mimeType});
          resolve({size: this.lastClip.size, startedAt, endedAt});
        };
        recorder.onerror = reject;
        recorder.stop();
      });
    },
    readSlice(offset, length) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(this.lastClip.slice(offset, offset + length, 'video/webm'));
      });
    },
  };
})();"""


def audio_db(value):
    return round(20 * math.log10(value), 2) if value > 0 else None


def encode(ffmpeg, source, target):
    import numpy as np

    subprocess.run([
        ffmpeg, '-n', '-hide_banner', '-loglevel', 'error', '-xerror', '-i', str(source),
        '-map', '0:v:0', '-map', '0:a:0',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', str(target),
    ], check=True)
    decoded = subprocess.run([
        ffmpeg, '-hide_banner', '-loglevel', 'warning', '-xerror', '-i', str(target), '-map', '0:a:0',
        '-c:a', 'pcm_f32le', '-f', 'f32le', '-',
    ], check=True, capture_output=True)
    probe = subprocess.run([ffmpeg, '-hide_banner', '-i', str(target)], capture_output=True, text=True)
    stereo = next(line.strip() for line in probe.stderr.splitlines() if 'Audio: aac' in line)
    assert '48000 Hz, stereo' in stereo, stereo
    samples = np.frombuffer(decoded.stdout, dtype='<f4').reshape(-1, 2)
    peak = np.max(np.abs(samples), axis=0).tolist()
    rms = np.sqrt(np.mean(np.square(samples), axis=0)).tolist()
    assert all(level > .0001 for level in rms), (target.name, rms)
    assert all(level < .999 for level in peak), (target.name, peak)
    luma_spreads = []
    for second in (.35, len(samples) / 96000):
        frame = subprocess.run([
            ffmpeg, '-hide_banner', '-loglevel', 'error', '-ss', str(second), '-i', str(target),
            '-map', '0:v:0', '-vf', 'scale=160:90', '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', '-',
        ], check=True, capture_output=True)
        assert len(frame.stdout) == 160 * 90, (target.name, second, len(frame.stdout))
        luma_spreads.append(round(float(np.std(np.frombuffer(frame.stdout, dtype=np.uint8))), 2))
    assert max(luma_spreads) > 4, (target.name, luma_spreads)
    return dict(
        seconds=round(len(samples) / 48000, 3), sampleRate=48000,
        peakDbfs=[audio_db(level) for level in peak], rmsDbfs=[audio_db(level) for level in rms],
        stereoDifferenceRmsDbfs=audio_db(float(np.sqrt(np.mean(np.square(samples[:, 0] - samples[:, 1]))))),
        videoTestFrameLumaStd=luma_spreads,
    )


def score_matches(out, evidence, score_dir):
    import wave
    import numpy as np

    expected = ('tide', 'loop_pier', 'loop_forest', 'loop_river', 'loop_ridge',
                'loop_isles', 'loop_city', 'loop_sea', 'loop_battle', 'loop_pressure')
    library = []
    for name in expected:
        path = score_dir / ('tide.wav' if name == 'tide' else f'Rework/{name}.wav')
        with wave.open(str(path), 'rb') as source:
            assert (source.getnchannels(), source.getsampwidth()) == (2, 2), path.name
            rate, count = source.getframerate(), source.getnframes()
            pcm = np.frombuffer(source.readframes(count), dtype='<i2').reshape(-1, 2)
        starts = (np.arange(120) + 2) * count / 123 - .08 * rate
        offsets = .16 * rate * np.arange(150) / 150
        indices = (starts[:, None] + offsets).astype(int)
        energy = np.mean((pcm[indices] / 32768) ** 2, axis=(1, 2))
        signature = 10 * np.log10(np.maximum(energy, 1e-8))
        library.append((name, count / rate, signature))
    graph = evidence['audioGraph']
    points = {}
    for start in graph['starts']:
        buffer = start['buffer']
        if not buffer or buffer['id'] not in graph['signatures'] or buffer['id'] in points:
            continue
        signature = graph['signatures'][buffer['id']]
        candidates = sorted([
            (float(np.corrcoef(reference, signature)[0, 1]), name)
            for name, seconds, reference in library if abs(seconds - buffer['seconds']) < .075
        ], reverse=True)
        if not candidates:
            continue
        score, name = candidates[0]
        if score >= .9 and (len(candidates) == 1 or score - candidates[1][0] >= .06):
            points[buffer['id']] = dict(clip=name, correlation=round(score, 4), seconds=buffer['seconds'])
    events = [
        dict(at=row['at'], tag=row['tag'], loop=row['loop'], context=row['context'],
             **points[row['buffer']['id']])
        for row in graph['starts'] if row['buffer'] and row['buffer']['id'] in points
    ]
    stages = {
        'loop_pier': ('camp-entry', '01-camp', 'camp'),
        'tide': ('east-road', 'travel-to-wharf', '03-wharf', 'wharf'),
        'loop_forest': ('travel-to-wharf',),
        'loop_ridge': ('travel-to-wharf', '03-east-road', 'east-road'),
        'loop_isles': ('gate-outside-Isles', 'inside-Isles'),
        'loop_city': ('gate-outside-City', 'inside-City'),
        'loop_sea': ('gate-outside-Sea', 'inside-Sea'),
        'loop_battle': ('before-duel', 'duel'),
        'loop_pressure': ('before-duel', 'duel'),
        'loop_river': ('water-route', 'water-arrival'),
    }
    verified = {
        name: sorted({row['tag'] for row in events if row['clip'] == name and row['tag'] in tags
                      and row['loop'] and row['context'] == 'running'})
        for name, tags in stages.items()
    }
    matches = dict(method='Browser decoded PCM envelope compared to local WAV, length tolerance 75ms',
                   clipsByFingerprint=points, starts=events, verifiedAtExpectedStage=verified)
    write_json(out / 'score-matches.json', matches)
    return matches


class Check:
    def __init__(self, tab, out, work, legacy=False):
        self.tab, self.out, self.work = tab, out, work
        self.legacy = legacy
        self.run = Run(tab, out)
        self.clips, self.gains, self.events = [], {}, []
        tab.add_init_script(TAP)

    def start_clip(self, name):
        print('Capture', name, flush=True)
        self.tab.evaluate('name => qaSound.start(name)', name)

    def finish_clip(self, name):
        clip = self.tab.evaluate('qaSound.stop()')
        size = clip.pop('size')
        block_size = 256 * 1024
        with (self.work / (name + '.webm')).open('xb') as handle:
            for offset in range(0, size, block_size):
                url = self.tab.evaluate('args => qaSound.readSlice(...args)', [offset, block_size])
                handle.write(base64.b64decode(url.partition(',')[2], validate=True))
            assert handle.tell() == size, (name, size, handle.tell())
        self.tab.evaluate('qaSound.lastClip = null')
        self.clips.append(dict(name=name, **clip))

    def mark(self, tag, place=None):
        at = self.tab.evaluate('tag => {qaSound.media.tag=tag; return performance.now()/1000}', tag)
        self.events.append(dict(tag=tag, at=at, position=place))

    def options(self, music=None, effects=None, ambience=None, photo=None):
        r = self.run
        r.key('Escape')
        # Tide SettingsHud at 1440 × 810. Each step is 20 percent, starting at mute.
        rows = (264, 337) if self.legacy else (237, 294, 350)
        for level, y in zip((music, effects, ambience), rows):
            if level is not None:
                r.click(round(391 + level * 63.12), y)
        if photo:
            r.snap(photo, 120)
        r.key('Escape')

    def measure(self, name, seconds=2.0, attack=False):
        self.mark(name)
        self.tab.wait_for_timeout(650)
        values = []
        end = time.monotonic() + seconds
        if attack:
            self.tab.keyboard.down('e')
            self.tab.wait_for_timeout(45)
            self.tab.keyboard.up('e')
        while time.monotonic() < end:
            values.append(self.tab.evaluate('qaSound.read()'))
            self.tab.wait_for_timeout(110)
        self.gains[name] = dict(
            peakDbfs=audio_db(max(row['peak'] for row in values)),
            medianRmsDbfs=audio_db(statistics.median(row['rms'] for row in values)),
            samples=values,
        )
        print(name, self.gains[name]['peakDbfs'], flush=True)

    def check_options(self):
        self.start_clip('02-sound-controls')
        if self.legacy:
            self.options(music=0, photo='02-music-muted')
            self.measure('effects-and-ambience-only')
            self.options(effects=0, photo='02-all-muted')
        else:
            self.options(music=0, effects=0, photo='02-ambience-only')
            self.measure('ambience-only')
            self.options(ambience=0, photo='02-all-muted')
        self.measure('all-muted')
        if not self.legacy:
            self.options(effects=4, photo='02-effects-only')
            self.measure('effects-only', attack=True)
        self.options(music=2 if self.legacy else 3, effects=0, photo='02-music-restored')
        self.measure('music-only')
        self.options(effects=4, ambience=2)
        self.measure('restored')
        self.finish_clip('02-sound-controls')
        quiet = self.gains['all-muted']['peakDbfs']
        assert quiet is None or quiet < -70, quiet
        for name, data in self.gains.items():
            if name != 'all-muted':
                peak = data['peakDbfs']
                assert peak is not None and peak > -60, (name, peak)

    def heading(self, heading=0):
        for _ in range(7):
            angle = (self.run.meter(timeout=12)['yaw'] - heading + 180) % 360 - 180
            if abs(angle) < 3:
                return
            self.run.key('z' if angle > 0 else 'v', max(45, round(min(170, abs(angle)) * 1000 / 106.26)))
            self.tab.wait_for_timeout(600)
        raise AssertionError(f'Could not align heading to {heading}')

    def follow(self, item, from_camp=False, map_page=0):
        r = self.run
        if from_camp:
            self.mark('travel-to-wharf')
        r.key('m')
        for _ in range(map_page):
            r.click(1370, 627)
        if map_page:
            r.snap('river-map', 250)
        r.click(1100, 246 + item * 62)
        r.key('t')
        previous = None
        recording_wharf = False
        east_road = None
        for _ in range(95 if from_camp else 28):
            self.tab.wait_for_timeout(1480 if from_camp else 940)
            place = r.meter(timeout=12)
            if from_camp and east_road is None and -113 < place['x'] < -84 and place['z'] < 8:
                self.start_clip('03-east-road')
                self.mark('east-road', place)
                r.snap('03-east-road', 120)
                east_road = 'recording'
            if east_road == 'recording' and place['x'] >= -84:
                self.finish_clip('03-east-road')
                east_road = 'finished'
            if from_camp and not recording_wharf and place['x'] > -58 and place['z'] > -42:
                self.start_clip('03-wharf')
                self.mark('wharf', place)
                r.snap('03-wharf', 120)
                recording_wharf = True
            if previous and abs(previous['x'] - place['x']) + abs(previous['z'] - place['z']) < .14:
                if recording_wharf:
                    self.tab.wait_for_timeout(3200)
                    self.finish_clip('03-wharf')
                return place
            previous = place
        raise TimeoutError(f'Map tracking timeout for item {item}')

    def battle(self):
        r = self.run
        r.walk('x', 25.87, 'City')
        self.start_clip('06-city-battle')
        self.mark('before-duel', r.meter('City'))
        r.key('f')
        self.mark('duel')
        r.key('e')
        self.tab.wait_for_timeout(730)
        r.key('q')
        r.snap('06-city-battle', 170)
        self.tab.wait_for_timeout(1400)
        r.key('1')
        r.key('q')
        self.tab.wait_for_timeout(800)
        for _ in range(10):
            r.key('j')
        self.tab.wait_for_timeout(2850)
        self.finish_clip('06-city-battle')

    def travel(self):
        r = self.run
        for i, (zone, anchor, clip) in enumerate([
            ('Isles', 0, '04-paper-gate'), ('City', -23, '05-flower-gate'), ('Sea', 23, '07-whale-gate'),
        ]):
            s = self.follow(i, from_camp=i == 0)
            assert abs(s['x'] - anchor) < 2.4 and 9 < s['z'] < 15, s
            self.heading()
            if s['z'] >= 14.5:
                r.walk('z', 11)
            r.walk('x', anchor)
            if s['z'] < 10:
                r.walk('z', 10.8)
            self.start_clip(clip)
            self.mark('gate-outside-' + zone, r.meter())
            r.key('w', 1910)
            r.waitfor('TIDE shore ' + zone, 45)
            self.mark('inside-' + zone, r.meter(zone, 15))
            r.snap(clip, 1200)
            self.tab.wait_for_timeout(5300)
            if zone == 'City':
                self.finish_clip(clip)
                self.battle()
                clip = '06-city-return'
                self.start_clip(clip)
            else:
                r.key('w', 800)
                r.key('e')
                self.tab.wait_for_timeout(1100)
            r.click(99, 55)
            r.waitfor('TIDE shore Pier', 45)
            s = r.meter(timeout=15)
            assert abs(s['x'] - anchor) < .25 and abs(s['z'] - 10.8) < .25, s
            self.mark('gate-return-' + zone, s)
            r.snap('return-' + zone, 600)
            self.tab.wait_for_timeout(2600)
            self.finish_clip(clip)

    def visit_river(self):
        self.start_clip('river-route')
        self.mark('water-route')
        # First full map page after the gates lists camp and stations 1 to 5.
        position = self.follow(3, map_page=1)
        assert abs(position['x'] + 532) < 3 and abs(position['z'] + 259) < 3, position
        self.mark('water-arrival', position)
        self.run.snap('river-arrival', 3500)
        self.tab.wait_for_timeout(5200)
        self.finish_clip('river-route')

    def play(self, url, smoke, river=False):
        r = self.run
        self.tab.goto(url + 'tide/?journey=2&tideMeasure=1', wait_until='domcontentloaded')
        self.mark('camp-loading')
        r.waitfor('TIDE shore Pier', 180)
        r.snap('00-title', 500)
        self.mark('camp-entry')
        r.key('Enter')
        r.key('F2')
        s = r.meter(timeout=15)
        assert abs(s['x'] + 497) < .2 and abs(s['z'] + 312) < .2, s
        if river:
            self.visit_river()
            assert not r.issues, r.issues[:3]
            return
        self.start_clip('01-camp')
        self.mark('camp', s)
        r.snap('01-camp', 700)
        self.tab.wait_for_timeout(4400)
        r.key('e')
        self.tab.wait_for_timeout(1400)
        self.finish_clip('01-camp')
        self.check_options()
        if not smoke:
            r.key('3')
            self.travel()
        assert not r.issues, r.issues[:3]


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def fingerprint(path):
    digest = hashlib.sha256()
    with path.open('rb') as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def package_record(game, archive):
    release = game.parent
    with ZipFile(archive) as package:
        members = [entry for entry in package.infolist() if not entry.is_dir()]
        for entry in members:
            path = release.parent / entry.filename
            assert path.resolve().is_relative_to(release) and path.is_file(), entry.filename
            assert path.stat().st_size == entry.file_size, entry.filename
        for entry in members:
            if entry.filename.startswith(release.name + '/game/tide/'):
                with package.open(entry) as payload:
                    checksum = hashlib.sha256()
                    for chunk in iter(lambda: payload.read(1024 * 1024), b''):
                        checksum.update(chunk)
                assert checksum.hexdigest() == fingerprint(release.parent / entry.filename), entry.filename
    return dict(name=archive.name, bytes=archive.stat().st_size, sha256=fingerprint(archive), extractedFiles=len(members))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path, help='Unpacked game directory containing tide/')
    parser.add_argument('out', type=Path, help='New evidence directory')
    parser.add_argument('--smoke', action='store_true', help='Only exercise camp and sound controls')
    parser.add_argument('--river', action='store_true', help='Supplemental real walk to the river district')
    parser.add_argument('--legacy', action='store_true', help='Use the previous two-slider settings layout')
    parser.add_argument('--score', type=Path, help='Compare browser source starts to this Music/ WAV directory')
    parser.add_argument('--package', type=Path, help='Verify this archive against its full extracted payload')
    args = parser.parse_args()
    if args.smoke and args.river:
        parser.error('--smoke and --river are mutually exclusive')
    game = args.game.resolve()
    assert (game / 'tide/index.html').is_file()
    package = package_record(game, args.package) if args.package else None
    args.out.mkdir(parents=True)
    work = ROOT / 'valley/node_modules/.tide/sound13/webqa' / (args.out.name + '-' + str(time.time_ns()))
    work.mkdir(parents=True)
    artifacts = sorted((game / 'tide').rglob('*'))
    evidence = dict(
        scope='river' if args.river else 'camp' if args.smoke else 'camp, wharf, three physical gates and City combat',
        package=package, journey=2, input='keyboard and mouse in a fresh Playwright browser context',
        viewport=dict(width=1440, height=810), sourceFiles={
            path.relative_to(game).as_posix(): fingerprint(path) for path in artifacts if path.is_file()
        },
    )
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    with site(game) as url, sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-webgl', '--ignore-gpu-blocklist',
            '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        ])
        evidence['chrome'] = chrome.version
        tab = chrome.new_page(viewport=evidence['viewport'], device_scale_factor=1, locale='zh-CN')
        qa = Check(tab, args.out, work, args.legacy)
        try:
            qa.play(url, args.smoke, args.river)
        except Exception:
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
            evidence.update(stages=qa.events, gainTests=qa.gains, clips=qa.clips, pageErrors=qa.run.issues)
            write_json(args.out / 'sound.json', evidence)
    assert evidence['audioGraph']['starts'] and not evidence['audioGraph']['decodeRejected']
    if not args.smoke and not args.river:
        frames = [json.loads(message.split('TIDE FRAME ', 1)[1]) for _, _, message in events if 'TIDE FRAME ' in message]
        evidence['cityBattleFrames'] = sum(frame['battleFrames'] for frame in frames if frame['zone'] == 'City')
        assert evidence['cityBattleFrames'] > 0, frames
    for clip in evidence['clips']:
        name = clip['name']
        target = args.out / (name + '.mp4')
        clip['file'] = target.name
        clip.update(encode(ffmpeg, work / (name + '.webm'), target))
        print(name, clip['seconds'], clip['peakDbfs'], clip['rmsDbfs'], flush=True)
        write_json(args.out / 'sound.json', evidence)
    if args.score:
        matches = score_matches(args.out, evidence, args.score)
        missing = [name for name, tags in matches['verifiedAtExpectedStage'].items()
                   if not tags and ((name == 'loop_river') == args.river)]
        assert args.smoke or not missing, missing
    print('DESKTOP SOUND PASS', evidence['chrome'], flush=True)


if __name__ == '__main__':
    main()
