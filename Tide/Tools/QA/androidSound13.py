"""Play and record APK 1.2.1 (23) on the isolated sound QA snapshot-free AVD."""

import argparse
from array import array
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import time

import android12 as touch


WORK = touch.ROOT / "valley/node_modules/.tide/sound13/androidqa"
AVD = WORK / "avd/EchoTideQA.avd"
OUT = touch.ROOT / "verification/valley/sound13/android"
AAPT = Path(r"D:\anzhuo\build-tools\36.0.0\aapt2.exe")
VERSION = "1.2.1"
VERSION_CODE = "23"
APP = touch.APP

STAGES = {
    "camp": """
        tap:1700:500 wait:0.7 shot:00-title begin:01-camp wait:1
        tap:858:880 wait:0.4 tap:690:766 wait:3 meter wait:2 pos:Pier shot:01-camp
        tap:2322:416 wait:0.6
        tap:2013:936 wait:3 tap:2212:893 wait:1 end
    """,
    "options": """
        tap:2324:76 wait:0.6 shot:02-sound-default
        tap:825:316 tap:825:391 tap:825:467 wait:1 shot:03-muted tap:1714:233 wait:2
        begin:02-muted wait:1 tap:2013:936 wait:4 end
        tap:2324:76 wait:0.6 tap:1077:316 wait:0.9 shot:04-music-only
        tap:1714:233 wait:2 begin:03-music-only wait:1 tap:2212:893 wait:4 end
        tap:2324:76 wait:0.6 tap:825:316 tap:1161:391 wait:0.9 shot:05-effects-only
        tap:1714:233 wait:2 begin:04-effects-only wait:1 tap:2212:893 wait:1.4
        stick:0:1:0.8 stick:0:-1:0.8 wait:2 end
        tap:2324:76 wait:0.6 tap:1077:316 wait:0.5 tap:993:467 wait:0.5
        tap:1714:233 wait:2
    """,
    "original": """
        begin:05-original wait:1 tap:1802:666 wait:24 shot:06-original
        tap:1202:1008 wait:8 restore pos:Pier shot:07-original-return end
    """,
    "hike": """
        tap:330:76 wait:0.5 shot:08-map tap:1760:329 wait:0.7
        tap:273:179 wait:75 await:0 shot:09-paper-outside
    """,
    "paper": """
        begin:06-paper wait:1 cross:0 pos:Isles shot:10-paper-inside
        wait:7 exit:0 shot:11-paper-return wait:5 end
    """,
    "flower": """
        tap:330:77 wait:0.5 tap:1760:413 wait:0.7 tap:273:179
        wait:2.4 await:1 shot:12-flower-outside begin:07-flower-battle
        wait:1 cross:1 pos:City shot:13-flower-inside wait:4
        stick:1:0:7.92 wait:0.6 shot:14-duel-start tap:1800:665
        wait:0.23 tap:2014:935 wait:1.8 tap:2211:890 shot:15-duel
        wait:6 tap:1857:931 wait:0.2 tap:2014:936 wait:1.2
        swipe:2212:893:2212:893:840 wait:4 exit:1 shot:16-flower-return wait:5 end
    """,
    "whale": """
        tap:330:75 wait:0.5 tap:1760:494 wait:0.6 tap:273:179
        wait:4.7 await:2 shot:17-whale-outside begin:08-whale
        wait:1 cross:2 pos:Sea shot:18-whale-inside wait:9
        exit:2 shot:19-whale-return wait:5 end
    """,
    "ambience": """
        tap:2324:76 wait:0.6 tap:825:316 tap:825:391 tap:1247:467
        wait:1 shot:23-ambience-high tap:1714:233 wait:4
        begin:09-ambience-high wait:17 end
        tap:2324:76 wait:0.6 tap:825:467 wait:1 shot:24-ambience-muted
        tap:1714:233 wait:4 begin:10-ambience-muted wait:10 end
        tap:2324:76 wait:0.6 tap:1077:316 wait:0.5 tap:1161:391 wait:0.5
        tap:993:467 wait:0.5 tap:1714:233 wait:2
    """,
    "resume": """
        shot:20-before-resume restart wait:20 shot:21-restart
        tap:689:765 wait:2 restore checkresume shot:22-resume
    """,
}


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def identity():
    require(touch.adb("emu", "avd", "name").splitlines()[0] == "EchoTideQA",
            "Unexpected emulator name")
    actual = Path(touch.adb("emu", "avd", "path").splitlines()[0]).resolve()
    require(actual == AVD.resolve(), "5584 belongs to a different AVD")


def device_ready():
    identity()
    require(touch.adb("shell", "getprop", "sys.boot_completed") == "1",
            "The isolated AVD is still booting")
    require("1080x2400" in touch.adb("shell", "wm", "size"),
            "Expected the 2400 x 1080 landscape profile")


def matches_version(data):
    return (re.search(r"\bversionCode=" + re.escape(VERSION_CODE) + r"\b", data)
            and re.search(r"\bversionName=" + re.escape(VERSION) + r"\s*$", data, re.M))


def validate_installed():
    require(matches_version(touch.adb("shell", "dumpsys", "package", APP)),
            "Unexpected installed package version")


def install(apk, expected_sha):
    digest = sha256()
    with apk.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    sha = digest.hexdigest()
    require(sha == expected_sha.lower(), "APK SHA-256 differs from the delivery artifact")
    badging = subprocess.check_output([str(AAPT), "dump", "badging", str(apk)],
                                      encoding="utf8", errors="replace", timeout=30)
    expected = f"package: name='{APP}' versionCode='{VERSION_CODE}' versionName='{VERSION}'"
    require(badging.splitlines()[0].startswith(expected + " "), "Unexpected APK package/version")
    previous = touch.adb("shell", "pm", "list", "packages", APP)
    require("package:" + APP not in previous.splitlines(), "Expected an empty sound QA AVD")
    result = touch.adb("install", str(apk))
    require("Success" in result.splitlines(), "APK install failed")
    validate_installed()
    data = dict(avd="EchoTideQA", serial="emulator-5584", temporaryReadOnly=True,
                snapshots=False, existingApp=False, file=apk.name, sha256=sha,
                package=APP, version=VERSION, code=int(VERSION_CODE),
                display="2400x1080", install=result)
    (OUT / "install.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                                     encoding="utf8")


def open_game():
    result = touch.adb("shell", "am", "start", "-W", "-n", touch.ENTRY,
                       "--ez", "tideMeasure", "true")
    require("Status: ok" in result, "Activity did not start")


def logcat():
    require((pid := touch.adb("shell", "pidof", "-s", APP)).isdigit(),
            "No game process exists to inspect")
    lines = touch.adb("logcat", "--pid=" + pid, "-d", "-v", "epoch", "-s",
                      "Unity", "AndroidRuntime", "AudioTrack", "AudioSystem", "AAudio").splitlines()
    errors = []
    audio_errors = []
    filtered = []
    for line in lines:
        message = line.split(": ", 1)[-1]
        if any(context in message for context in ("Internal: JobTempAlloc", "To Debug, run")):
            continue
        filtered.append(line)
        if re.search(r"\b[EF]\s+(?:Unity|AndroidRuntime)\s*:|FATAL EXCEPTION|"
                     r"(?:NullReference|FMOD|Audio)Exception", line):
            errors.append(line)
        if re.search(r"\b[EF]\s+(?:AudioTrack|AudioSystem|AAudio)\s*:|"
                     r"(?:FMOD|Audio)(?:.*(?:could not|failed|error|underrun)|Exception)", line, re.I):
            audio_errors.append(line)
    (OUT / f"unity-{pid}.log").write_text("\n".join(filtered) + "\n", encoding="utf8")
    (OUT / f"unity-{pid}-diagnostics.json").write_text(
        json.dumps(dict(unityErrors=errors, audioErrors=audio_errors), ensure_ascii=False, indent=2)
        + "\n", encoding="utf8")
    require(not errors and not audio_errors, "Inspect Unity or audio errors in the diagnostics")


def audio_stats(path):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    subprocess.run([ffmpeg, "-v", "error", "-xerror", "-i", str(path),
                    "-map", "0:v:0", "-f", "null", "-"], check=True, timeout=80)
    raw = subprocess.check_output([ffmpeg, "-v", "error", "-xerror", "-i", str(path),
                                   "-map", "0:a:0", "-ac", "2", "-ar", "44100",
                                   "-f", "s16le", "-"], timeout=80)
    samples = array("h")
    samples.frombytes(raw)
    width = 2 * 44100
    require(len(samples) >= width * 3, "Recording does not contain at least three seconds of audio")

    def db(amplitude):
        return round(20 * math.log10(amplitude / 32768), 2) if amplitude else None

    windows = []
    for start in range(0, len(samples), width):
        window = samples[start:start + width]
        peak = max(max(window), -min(window))
        rms = math.sqrt(sum(sample * sample for sample in window) / len(window))
        windows.append(dict(second=start // width, peakDbFS=db(peak), rmsDbFS=db(rms)))
    peak = max(max(samples), -min(samples))
    record = dict(seconds=round(len(samples) / width, 3), channels=2, sampleRate=44100,
                  peakDbFS=db(peak),
                  nearClipSamples=sum(abs(sample) >= 32760 for sample in samples),
                  oneSecondWindows=windows)
    path.with_suffix(".json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf8")


class Run:
    def __init__(self, guest_recording):
        self.guest_recording = guest_recording
        self.capture = None

    def start_recording(self, name):
        require(self.capture is None and re.fullmatch(r"[\w-]+", name), "Invalid recording name")
        path = OUT / (name + ".webm")
        if self.guest_recording:
            self.capture = Path(name)
            return
        require(not path.exists(), "Recording already exists")
        result = touch.adb("emu", "screenrecord", "start", "--time-limit", "90",
                           "--size", "1200x540", "--bit-rate", "4000000", path.as_posix())
        require(result == "OK", "Emulator failed to start video and audio capture: " + result)
        self.capture = path

    def end_recording(self):
        path = self.capture
        require(path is not None, "No recording is active")
        self.capture = None
        if self.guest_recording:
            return
        result = touch.adb("emu", "screenrecord", "stop")
        require(result == "OK", "Emulator failed to finalize capture: " + result)
        require(path.is_file() and path.stat().st_size > 1024, "Recording produced no media")
        audio_stats(path)

    def action(self, action):
        name, _, argument = action.partition(":")
        if name == "begin":
            self.start_recording(argument)
        elif name == "end":
            self.end_recording()
        elif name == "log":
            logcat()
        elif name == "pos":
            area, x, z, yaw = touch.position()
            require(area == argument, f"Expected {argument}, found {area}")
            return dict(area=area, x=x, z=z, yaw=yaw)
        elif name == "restore":
            # The HUD option persists across restart, so first read it as-is.
            try:
                touch.position()
            except RuntimeError:
                touch.perform("meter")
                time.sleep(1.6)
        elif name == "restart":
            logcat()
            touch.perform(action)
        else:
            touch.perform(action)
            if name in ("cross", "exit", "await", "checkresume"):
                area, x, z, yaw = touch.position()
                return dict(area=area, x=x, z=z, yaw=yaw)
        return None

    def run(self, actions):
        for action in actions:
            event = dict(start=time.time(), action=action)
            if self.capture:
                event["capture"] = self.capture.name
            try:
                position = self.action(action)
                if position:
                    event["position"] = position
                event["ok"] = True
            except Exception as exc:
                event.update(ok=False, error=str(exc))
                raise
            finally:
                with (OUT / "events.jsonl").open("a", encoding="utf8") as stream:
                    print(json.dumps(dict(event, end=time.time()), ensure_ascii=False), file=stream)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--apk", type=Path)
    cli.add_argument("--sha256")
    cli.add_argument("--stop", action="store_true")
    cli.add_argument("--guest-recording", action="store_true",
                     help="Mark segments for a continuous Android System UI recording.")
    cli.add_argument("actions", nargs="*")
    args = cli.parse_args()
    if args.stop:
        identity()
        print(touch.adb("emu", "kill"))
        return
    device_ready()
    OUT.mkdir(parents=True, exist_ok=True)
    touch.OUT = OUT
    if args.apk:
        require(args.sha256 and re.fullmatch(r"[0-9a-fA-F]{64}", args.sha256),
                "Pass the expected SHA-256 with --sha256")
        install(args.apk, args.sha256)
        open_game()
    else:
        validate_installed()
    actions = [action for arg in args.actions for action in STAGES.get(arg, arg).split()]
    session = Run(args.guest_recording)
    try:
        session.run(actions)
    finally:
        if session.capture:
            session.end_recording()


if __name__ == "__main__":
    main()
