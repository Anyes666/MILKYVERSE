"""Interactive 1.2 acceptance on the read-only EchoTideQA AVD.

After installing the release with adb install -r, launch with --ez tideMeasure
true. Use 'python android12.py shot:title' to inspect the selected journey
before testing. Actions in events.jsonl are recorded in command-line order.
Screen coordinates are for the 2400 x 1080 landscape profile only.
Set ECHO_QA_RUN to an unused subdirectory name for a fresh capture.
For a fresh 1.2 app launch with journey three at camp, pass 'route' or one
of the stage names to repeat the same physical input sequence. 'meter' is
the F2 frame display switch. No coordinates or app files are injected.
"""
from pathlib import Path
import json, math, os, re, statistics, struct, subprocess, sys, time

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "verification/valley/return12/android"
if run := os.getenv('ECHO_QA_RUN'):
    if not re.fullmatch('[a-zA-Z0-9_-]+', run):
        raise ValueError('Expected a single run name')
    OUT /= run
APP = 'game.milkwa.echovalley.tideunity'
ENTRY = APP + '/com.unity3d.player.UnityPlayerActivity'
OLD = APP + '/game.milkwa.echovalley.ValleyActivity'

STAGES = {
    'camp': """
        shot:00-title tap:858:880 wait:0.4 tap:690:766 wait:1 shot:01-camp
        wait:10 frames tap:2322:416 wait:0.55 shot:02-switch tap:2013:936
        shot:03-skill wait:1 tap:1802:666 wait:5 shot:04-original wait:10
        shot:05-original-camp tap:1202:1008 wait:3 shot:06-original-return
        tap:330:76 wait:0.5 shot:07-map tap:1760:329 wait:0.7 shot:08-target
        tap:273:179 wait:1.35 shot:09-run frames
    """,
    'hike': """
        wait:30 shot:10-route frames wait:46 shot:11-path wait:18 shot:12-pass
        frames meter wait:2 await:0 shot:13-paper-outside frames
    """,
    'paper': """
        cross:0 shot:14-paper-inside wait:7 frames swipe:1450:465:1810:480:510
        wait:0.4 shot:15-camera exit:0 shot:16-paper-return frames
        tap:330:77 wait:0.5 tap:1760:413 wait:0.7 tap:273:179 wait:2.4
        shot:17-around-fence await:1 shot:18-flower-outside frames
    """,
    'flower': """
        cross:1 shot:19-flower-inside wait:7 frames stick:1:0:7.92
        wait:0.6 frames shot:20-duel-start
    """,
    'duel': """
        tap:1800:665 wait:0.23 tap:2014:935 wait:0.3 shot:21-duel-shield
        wait:1.8 tap:2211:890 shot:22-duel wait:6 frames
        tap:1857:931 wait:0.15 shot:23-burst tap:2014:936 wait:0.7
        swipe:2212:893:2212:893:840 shot:24-heavy wait:3 frames
        tap:2323:200 wait:0.5 tap:1855:940 wait:0.2 shot:25-switch-burst
        wait:0.45 tap:2013:935 wait:0.6 tap:2215:887 wait:0.2 tap:2215:887
        wait:0.2 tap:2215:887 wait:0.75 shot:26-duel-finish frames
        wait:2 tap:1802:666 wait:0.85 shot:27-rematch exit:1 shot:28-flower-return frames
    """,
    'whale': """
        tap:330:75 wait:0.5 tap:1760:494 wait:0.6 tap:273:179 wait:4.7
        shot:29-whale-road await:2 shot:30-whale-outside frames cross:2
        shot:31-whale-inside wait:7 frames exit:2 shot:32-whale-return frames
        tap:2324:76 wait:0.4 shot:33-settings tap:1714:233 wait:4
    """,
    'resume': """
        restart wait:7 shot:34-restart tap:689:765 wait:1.2 meter wait:2
        shot:35-resume frames checkresume
    """
}


def adb(*args, binary=False):
    data = subprocess.check_output([r'D:\anzhuo\platform-tools\adb.exe',
                                    '-s', 'emulator-5584', *map(str, args)], timeout=55)
    return data if binary else data.decode('utf8', 'replace').strip()


def foreground():
    for line in adb('shell', 'dumpsys', 'activity', 'activities').splitlines():
        if 'topResumedActivity=' in line or 'mResumedActivity:' in line:
            for activity in (ENTRY, OLD):
                if activity in line:
                    return activity
    raise RuntimeError("Tide must be in the foreground")


def frames():
    pid = adb('shell', 'pidof', '-s', APP)
    assert pid.isdigit()
    lines = adb('logcat', '--pid=' + pid, '-d', '-v', 'epoch', '-s', 'Unity', 'AndroidRuntime').splitlines()
    path = OUT / 'unity.log'
    old = path.read_text(encoding='utf8').splitlines() if path.exists() else []
    logs = dict.fromkeys(old)
    for line in lines:
        if 'TIDE ' in line:
            logs[line.split()[0] + ' ' + pid + ' ' + line[line.index('TIDE '):]] = None
        if re.search(r'Exception:|FATAL EXCEPTION|NullReference| E Unity ', line):
            print('ERROR', line[:220])
    path.write_text(''.join(line+'\n' for line in logs), encoding='utf8')
    for line in list(logs)[-3:]:
        print(line)
    summarize(path)


def summarize(path):
    groups = {}
    for line in path.read_text(encoding='utf8').splitlines():
        if ' TIDE FRAME ' not in line:
            continue
        epoch, _, data = line.partition(' TIDE FRAME ')
        w = json.loads(data)
        if w['reason'] != 'interval':
            continue
        if w['battleFrames']:
            activity = 'battle' if w['battleFrames'] == w['n'] else 'partial-battle'
        elif w['distance'] >= 25:
            activity = 'travel'
        elif w['distance'] < .05 and w['turn'] < .1:
            activity = 'stationary'
        else:
            activity = 'mixed'
        quality = 'light' if w['light'] else 'fine'
        key = f"{w['zone']} {quality} {w['cap']} {activity}"
        groups.setdefault(key, []).append(dict(stamp=epoch, **w))
    report = {}
    for key, samples in groups.items():
        p95 = [w['p95Ms'] for w in samples]
        totals = {k:sum(w[k] for w in samples) for k in
                  ('seconds', 'n', 'battleFrames', 'over33', 'over50', 'over100', 'distance')}
        report[key] = dict(windows=len(samples), fps=totals['n']/totals['seconds'],
                           windowMedianP95ms=statistics.median(p95), windowWorstP95ms=max(p95),
                           maxMs=max(w['maxMs'] for w in samples), **totals,
                           stamps=[w['stamp'] for w in samples])
    path.with_name('summary.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf8')


def position():
    """Read the in-game performance overlay's latest log, never save data."""
    pid = adb('shell', 'pidof', '-s', APP)
    assert pid.isdigit()
    for _ in range(8):
        lines = adb('logcat', '--pid=' + pid, '-d', '-v', 'epoch', '-s', 'Unity')
        for line in reversed(lines.splitlines()):
            hit = re.search(r'TIDE meter (\w+) x=([-\d.]+) z=([-\d.]+) yaw=([-\d.]+)', line)
            if hit and abs(float(line.split()[0])-time.time()) < 2:
                return hit[1], *map(float, hit.groups()[1:])
        time.sleep(.3)
    raise RuntimeError('Enable the FPS display in Settings first')


def perform(action):
    name, *args = action.split(':')
    if name == 'wait':
        time.sleep(float(args[0]))
        return
    if name == 'frames':
        frames()
        return
    component = foreground()
    print(action, component.split('.')[-1], flush=True)
    if name == 'shot':
        assert re.fullmatch('[a-zA-Z0-9_-]+', args[0])
        path = OUT / (args[0]+'.png')
        data = adb('exec-out', 'screencap', '-p', binary=True)
        assert data.startswith(b'\x89PNG') and struct.unpack('>II', data[16:24]) == (2400, 1080)
        with path.open('xb') as handle:
            handle.write(data)
    elif name in ('tap', 'swipe'):
        assert len(args) == (2 if name == 'tap' else 5)
        adb('shell', 'input', name, *map(int, args))
    elif name in ('guide', 'meter'):
        adb('shell', 'input', 'keyevent', 48 if name == 'guide' else 132)
    elif name == 'await':
        gate = int(args[0])
        assert gate in (0, 1, 2)
        deadline = time.monotonic() + (110 if gate == 0 else 40)
        previous = None
        while time.monotonic() < deadline:
            area, x, z, yaw = position()
            if (area == 'Pier' and abs(x-(0, -23, 23)[gate])<1 and 11.7 < z < 14
                    and previous == (x, z)):
                return
            previous = (x, z)
            time.sleep(1.2)
        raise RuntimeError('Did not stop before gate ' + str(gate))
    elif name == 'checkresume':
        area, x, z, yaw = position()
        assert area == 'Pier' and abs(x-23)<.1 and abs(z-10.8)<.1
    elif name == 'approach':
        # A short, straight joystick push at the doorway. No in-game navigation
        # or position writes. The camera angle comes from the public FPS overlay.
        area, x, z, yaw = position()
        dest_x, dest_z = map(float, args)
        assert area == 'Pier' and -39 < dest_x < -10 and -5 < dest_z < 36
        dx, dz = dest_x - x, dest_z - z
        distance = math.hypot(dx, dz)
        assert .28 < distance < 12, (area, x, z, distance)
        angle = math.atan2(dx, dz) - math.radians(yaw)
        seconds = max(.04, distance/3.23 - .06)
        perform(f'stick:{math.sin(angle):.3f}:{math.cos(angle):.3f}:{seconds:.3f}')
        time.sleep(1.45)
        print('After push:', position(), flush=True)
    elif name == 'cross':
        gate = int(args[0])
        assert gate in (0, 1, 2)
        area, x, z, yaw = position()
        dx, dz = (0, -23, 23)[gate] - x, 15-z
        assert area == 'Pier' and 0 < dz <= 4.5 and abs(dx) < 3, (area, x, z, yaw)
        angle = math.atan2(dx, dz) - math.radians(yaw)
        seconds = math.hypot(dx, dz)/3.23 + .52
        perform(f'stick:{math.sin(angle):.3f}:{math.cos(angle):.3f}:{seconds:.3f}')
        time.sleep(3)
        assert position()[0] == ('Isles', 'City', 'Sea')[gate]
    elif name == 'exit':
        gate = int(args[0])
        assert gate in (0, 1, 2)
        assert position()[0] == ('Isles', 'City', 'Sea')[gate]
        perform('tap:267:69')
        time.sleep(2.1)
        area, x, z, yaw = position()
        assert area == 'Pier' and abs(x-(0,-23,23)[gate])<.1 and abs(z-10.8)<.1, (area, x, z)
    elif name == 'stick':
        x, y, seconds = map(float, args)
        x = 345 + round(x*232)
        y = 771 - round(y*232)
        assert 0.03 <= seconds <= 22 and 0 < x < 1000 and 0 < y < 1080
        adb('shell', f'input touchscreen motionevent DOWN 345 771; input touchscreen motionevent MOVE {x} {y}; '
                     f'sleep {seconds:.3f}; input touchscreen motionevent UP {x} {y}')
    elif name == 'restart':
        assert component == ENTRY
        frames()
        adb('shell', 'am', 'force-stop', APP)
        adb('shell', 'am', 'start', '-n', ENTRY, '--ez', 'tideMeasure', 'true')
    else:
        raise ValueError(action)


if __name__ == '__main__':
    if adb('emu', 'avd', 'name').splitlines()[0] != 'EchoTideQA':
        raise RuntimeError('Unexpected AVD')
    adb('wait-for-device')
    version = adb('shell', 'dumpsys', 'package', APP)
    assert 'versionCode=22 ' in version and 'versionName=1.2.0' in version
    assert '1080x2400' in adb('shell', 'wm', 'size')
    OUT.mkdir(parents=True, exist_ok=True)
    actions = []
    for arg in sys.argv[1:]:
        if arg == 'route' or arg in STAGES:
            if not run:
                raise ValueError('Set ECHO_QA_RUN to keep each run separate')
            for stage in STAGES.values() if arg == 'route' else (STAGES[arg],):
                actions.extend(stage.split())
        else:
            actions.append(arg)
    for action in actions:
        event = dict(start=time.time(), action=action)
        perform(action)
        with (OUT / 'events.jsonl').open('a', encoding='utf8') as log:
            print(json.dumps(dict(event, end=time.time())), file=log)
