"""Verify APK 1.2.3 (25) with real touches and Android's application recording."""

import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import time

import androidSound13 as qa


qa.WORK = qa.touch.ROOT / "valley/node_modules/.tide/impact15/androidqa"
qa.AVD = qa.WORK / "avd/EchoTideQA.avd"
qa.OUT = qa.touch.ROOT / "verification/valley/impact15/android"
qa.VERSION = "1.2.3"
qa.VERSION_CODE = "25"
qa.touch.OUT = qa.OUT

SDK = Path(r"D:\anzhuo")
SLIDER_X = (825, 909, 993, 1077, 1161, 1247)
SLIDER_Y = (293, 362, 431, 499)
PRESETS = {
    "muted": (0, 0, 0, 0),
    "voice": (0, 0, 0, 5),
    "effects": (0, 4, 0, 0),
}
STAGES = {
    "camp": """
        wait:18 tap:1700:500 wait:0.7 shot:00-title tap:858:880 wait:1.2
        tap:690:766 wait:4 meter wait:2 pos:Pier shot:01-camp
        tap:2324:76 wait:1 shot:02-default-settings tap:1714:233 wait:2
    """,
    "wings": """
        begin:01-wings wait:1 jump-once wait:2.5 shot:03-ordinary-landed
        wait:1 jump-twice wait:4 shot:04-glide-landed end
    """,
    "normal": """
        begin:02-normal wait:1 attack-chain wait:1.4 tap:2013:936 wait:4
        shot:05-normal-skill end
    """,
    "muted": """
        preset:muted wait:4 begin:03-muted wait:1 tap:2322:306 wait:0.8
        attack-chain wait:1.6 tap:2013:936 wait:3 jump-once wait:2 end
    """,
    "voice": """
        preset:voice wait:4 begin:04-voice-only wait:1 tap:2322:200 wait:0.8
        attack-chain wait:1.5 tap:2013:936 wait:4
        tap:2322:416 wait:0.8 attack-chain wait:1.3 tap:2013:936 wait:4
        tap:2322:527 wait:0.8 tap:2013:936 wait:0.5 tap:2322:306
        wait:0.8 tap:2212:893 wait:3 end
    """,
    "effects": """
        preset:effects wait:4 tap:2322:200 wait:1.4
        begin:05-hammer-normal wait:1 tap:2212:893 wait:1.5 attack-chain wait:1.5
        swipe:2212:893:2212:893:840 wait:3 end
        begin:06-hammer-skill wait:1 tap:2013:936 wait:3 end
        tap:2322:416 wait:1.4
        begin:07-blade-normal wait:1 tap:2212:893 wait:1.5 attack-chain wait:1.5
        swipe:2212:893:2212:893:840 wait:3 end
        begin:08-blade-skill wait:1 tap:2013:936 wait:3 end
    """,
}


def port_in_use(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as client:
        client.settimeout(.3)
        return client.connect_ex(("127.0.0.1", port)) == 0


def launch_avd():
    for port in (5584, 5585):
        qa.require(not port_in_use(port), f"Port {port} is already in use")
    qa.require(not qa.AVD.exists(), "Expected a new task-only AVD directory")
    config = qa.touch.ROOT / "valley/node_modules/.tide/android/avd/EchoTideQA.avd/config.ini"
    profile = config.read_bytes()
    qa.AVD.mkdir(parents=True)
    # Initialize the hardware profile without reusing any installed app or save data.
    (qa.AVD / "config.ini").write_bytes(profile)
    (qa.AVD.parent / "EchoTideQA.ini").write_text(
        f"avd.ini.encoding=UTF-8\npath={qa.AVD}\npath.rel=avd\\EchoTideQA.avd\ntarget=android-36\n",
        encoding="utf8")
    env = os.environ.copy()
    env.update(ANDROID_HOME=str(SDK), ANDROID_SDK_ROOT=str(SDK),
               ANDROID_AVD_HOME=str(qa.AVD.parent),
               ANDROID_EMULATOR_HOME=str(qa.WORK / "emulator"),
               ANDROID_USER_HOME=str(qa.WORK / "user"),
               ANDROID_SDK_HOME=str(qa.WORK / "legacy"))
    for key in ("ANDROID_EMULATOR_HOME", "ANDROID_USER_HOME", "ANDROID_SDK_HOME"):
        Path(env[key]).mkdir()
    args = [str(SDK / "emulator/emulator.exe"), "-avd", "EchoTideQA", "-port", "5584",
            "-gpu", "host", "-no-window", "-read-only", "-no-snapshot",
            "-no-boot-anim", "-memory", "2560", "-cores", "2"]
    with (qa.WORK / "emulator.log").open("xb") as log:
        proc = subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL,
                                stdout=log, stderr=subprocess.STDOUT,
                                creationflags=subprocess.DETACHED_PROCESS)
    (qa.WORK / "launch.json").write_text(json.dumps(dict(pid=proc.pid, args=args), indent=2),
                                        encoding="utf8")
    print(f"Started the isolated emulator (PID {proc.pid}); wait for Android to boot.")


def shutdown_avd():
    qa.identity()
    print(qa.touch.adb("emu", "kill"))
    deadline = time.monotonic() + 20
    while any(port_in_use(port) for port in (5584, 5585)):
        qa.require(time.monotonic() < deadline, "The dedicated emulator ports did not close")
        time.sleep(.6)
    qa.OUT.mkdir(parents=True, exist_ok=True)
    (qa.OUT / "shutdown.txt").write_text("Dedicated emulator ports 5584 and 5585 closed.\n",
                                         encoding="utf8")


def gesture(*actions):
    commands = "; ".join(actions)
    qa.touch.adb("shell", commands)


def quick_settings():
    qa.touch.adb("shell", "cmd", "statusbar", "expand-settings")
    time.sleep(.6)
    gesture("input swipe 1100 70 1100 900 380", "sleep .6",
            "input swipe 2050 715 300 715 420", "sleep .6", "input tap 410 630")
    time.sleep(.8)


def recording_log():
    return qa.touch.adb("logcat", "-d", "-v", "epoch", "-s", "RecordingService",
                        "ScreenMediaRecorder", "ScreenInternalAudioRecorder")


def start_recording():
    qa.require(qa.touch.foreground() == qa.touch.ENTRY, "Unity must be the app selected for recording")
    qa.require("TYPE_SCREEN_CAPTURE" not in qa.touch.adb("shell", "dumpsys", "media_projection"),
               "A screen capture is already active")
    quick_settings()
    gesture("input tap 1587 701", "input swipe 1370 873 1370 505 330",
            "sleep .7", "input tap 1578 865", "sleep 2", "input tap 1111 633")
    time.sleep(6)
    projection = qa.touch.adb("shell", "dumpsys", "media_projection")
    qa.require("com.android.systemui" in projection and "TYPE_SCREEN_CAPTURE" in projection,
               "Check the one-app Android screen recorder picker")
    settings = [row for row in recording_log().splitlines() if "recording with audio source" in row]
    qa.require(settings and settings[-1].endswith("INTERNAL"),
               "The recorder must use device audio")
    qa.require(qa.touch.foreground() == qa.touch.ENTRY, "Unity is no longer the foreground app")


def list_recordings():
    text = qa.touch.adb("shell", "ls", "-1", "/sdcard/Movies")
    return {
        row.strip() for row in text.splitlines()
        if row.startswith("screen-") and row.endswith(".mp4")
    }


def stop_and_pull_recording():
    before = list_recordings()
    qa.touch.adb("shell", "cmd", "statusbar", "expand-notifications")
    time.sleep(.8)
    gesture("input tap 894 687")
    qa.touch.adb("shell", "cmd", "statusbar", "collapse")
    deadline = time.monotonic() + 35
    new = set()
    while not new and time.monotonic() < deadline:
        time.sleep(1.3)
        new = list_recordings() - before
    qa.require(len(new) == 1, "Expected one new file from Android's selected app recording")
    capture = new.pop()
    remote = "/sdcard/Movies/" + capture
    previous_size = None
    while time.monotonic() < deadline:
        size = qa.touch.adb("shell", "stat", "-c", "%s", remote)
        if size == previous_size and size.isdigit() and int(size) > 1024:
            break
        previous_size = size
        time.sleep(1.5)
    else:
        raise RuntimeError("Android did not finish saving the recording")
    output = qa.WORK / capture
    qa.require(not output.exists(), "The recording destination already exists")
    print(qa.touch.adb("pull", remote, output), flush=True)
    qa.require(output.stat().st_size == int(size), "Recording pull was incomplete")
    (qa.OUT / "guest-record.log").write_text(recording_log() + "\n", encoding="utf8")
    print(output, flush=True)


class Run(qa.Run):
    def __init__(self):
        super().__init__(guest_recording=True)

    def apply_preset(self, setting):
        from PIL import Image

        levels = PRESETS[setting]
        qa.touch.perform("tap:2324:76")
        time.sleep(1)
        for level, y in zip(levels, SLIDER_Y):
            qa.touch.perform(f"tap:{SLIDER_X[level]}:{y}")
            time.sleep(.55)
        filename = f"settings-{setting}"
        qa.touch.perform("shot:" + filename)
        with Image.open(qa.OUT / (filename + ".png")) as raw:
            image = raw.convert("RGB")
        actual = tuple(sum(image.getpixel((x, y)) == (113, 245, 218) for x in SLIDER_X[1:])
                       for y in SLIDER_Y)
        qa.require(actual == levels, f"The {setting} menu reads {actual}, expected {levels}")
        qa.touch.perform("tap:1714:233")

    def action(self, action):
        if action.startswith("preset:"):
            return self.apply_preset(action.split(":", 1)[1])
        if action in ("jump-once", "jump-twice", "attack-chain"):
            qa.require(qa.touch.foreground() == qa.touch.ENTRY, "Unity must receive the input")
            if action == "jump-once":
                gesture("input tap 2291 724")
            elif action == "jump-twice":
                gesture("input tap 2291 724", "sleep .22", "input tap 2291 724")
            else:
                gesture("input tap 2212 893", "sleep .28", "input tap 2212 893",
                        "sleep .28", "input tap 2212 893", "sleep .31", "input tap 2212 893")
            return None
        return super().action(action)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--launch-avd", action="store_true")
    parser.add_argument("--start-recording", action="store_true")
    parser.add_argument("--stop-recording", action="store_true")
    parser.add_argument("--shutdown", action="store_true")
    parser.add_argument("--apk", type=Path)
    parser.add_argument("--sha256")
    parser.add_argument("actions", nargs="*")
    args = parser.parse_args()
    if args.launch_avd:
        launch_avd()
        return
    if args.shutdown:
        shutdown_avd()
        return
    qa.device_ready()
    qa.OUT.mkdir(parents=True, exist_ok=True)
    if args.apk:
        qa.require(args.sha256 and len(args.sha256) == 64, "Pass the confirmed APK SHA-256")
        qa.install(args.apk, args.sha256)
        qa.open_game()
    else:
        qa.validate_installed()
    if args.start_recording:
        start_recording()
    actions = [action for arg in args.actions for action in STAGES.get(arg, arg).split()]
    try:
        Run().run(actions)
    finally:
        if args.stop_recording:
            stop_and_pull_recording()


if __name__ == "__main__":
    main()
