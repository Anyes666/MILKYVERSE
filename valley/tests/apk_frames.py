"""Time the offline APK on the dedicated EchoValleyQA virtual device only."""
import argparse
from datetime import datetime, timezone
import hashlib
from itertools import product
import json
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
APP = 'game.milkwa.echovalley'
SERIAL = 'emulator-5574'


def adb(*args):
    return subprocess.check_output(['adb', '-s', SERIAL, *args], timeout=45).decode('utf8').strip()


def require(value, message):
    if not value:
        raise RuntimeError(message)


def installed(apk):
    require(adb('emu', 'avd', 'name').splitlines()[0] == 'EchoValleyQA', 'Only the project AVD is supported')
    require(adb('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1', 'Expected airplane mode')
    file = adb('shell', 'pm', 'path', APP).removeprefix('package:')
    require(file.startswith('/data/app/') and file.endswith('/base.apk') and '\n' not in file, 'Unexpected package')
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    require(adb('shell', 'sha256sum', file).split()[0] == digest, 'Installed package differs from APK')
    return digest


def sample(area, fps):
    adb('shell', 'am', 'start', '-W', '-S', '-n', APP + '/.ValleyActivity', '--es', 'benchmark', area,
        '--es', 'character', 'frog', '--ei', 'fps', str(fps))
    pid = adb('shell', 'pidof', APP)
    require(pid.isdecimal(), 'Expected one running game process')
    deadline = time.monotonic() + 70
    time.sleep(24)
    while time.monotonic() < deadline:
        output = adb('logcat', '-d', '--pid=' + pid, '-v', 'raw', '-s', 'EchoBench:I', '*:S')
        for line in reversed(output.splitlines()):
            if not line.startswith('ECHO_FRAME_REPORT '):
                continue
            data = json.loads(line.removeprefix('ECHO_FRAME_REPORT '))
            require(data['area'] == area and data['character'] == 'frog', 'Unexpected sample')
            require(data['targetFps'] == fps and data['quality'] == 'high', 'Unexpected quality or cap')
            require(data['elapsedMs'] >= 19999 and data['frames'] > 0, 'Incomplete run')
            require(area == 'camp' or data['hitsDealt'] > 0, 'Missing combat contact')
            return data
        time.sleep(1)
    raise TimeoutError('Missing frame report for ' + area)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('--fps', type=int, default=30, choices=(30, 60))
    parser.add_argument('--repeats', type=int, default=2, choices=range(1, 6))
    args = parser.parse_args()
    digest = installed(args.apk)
    now = datetime.now(timezone.utc)
    directory = ROOT / 'verification/valley/echo-3/performance/apk-final' / now.strftime('%Y%m%dT%H%M%SZ')
    directory.mkdir(parents=True)
    report = dict(createdUtc=now.isoformat(), apkSha256=digest, avd='EchoValleyQA', airplane=True,
                  android=adb('shell', 'getprop', 'ro.build.version.release'), repeats=args.repeats,
                  fps=args.fps, samples=[], status='running')
    path = directory / 'frames.json'
    print(path, flush=True)
    try:
        for repeat, area in product(range(1, args.repeats + 1), ('camp', 'forest', 'boss')):
            data = sample(area, args.fps)
            report['samples'].append({'repeat': repeat, **data})
            path.write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
            print(repeat, area, data['fps'], data['p95Ms'], data['hitsDealt'], flush=True)
        report['status'] = 'passed'
    except Exception:
        report['status'] = 'failed'
        raise
    finally:
        path.write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
        adb('shell', 'am', 'force-stop', APP)


if __name__ == '__main__':
    main()
