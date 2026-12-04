"""Sample the foreground Echo Valley window and the host compositor over USB (hdc)."""
import argparse
import datetime
import json
import re
import subprocess
import time
from pathlib import Path


class SurfaceTrace:
    def __init__(self, hdc):
        self.hdc = str(hdc)
        self.layers = []

    def dump(self, argument):
        args = [self.hdc, "shell", "hidumper", "-s", "RenderService", "-a", argument]
        return subprocess.run(args, capture_output=True, text=True, encoding="utf-8",
                              errors="replace", check=True, timeout=10).stdout

    def find_layers(self):
        graph = self.dump("RSTree")
        matcher = r"SURFACE_NODE\[(\d+)\], hasRenderNode: 1, Parent \[(\d+)\], Name \[(.*?)\], hasConsumer: ([01]), Alpha: [^,]+, Visible: 1"
        nodes = {key: (parent, name, consumer) for key, parent, name, consumer in re.findall(matcher, graph)}
        instances = re.findall(r"SURFACE_NODE\[(\d+)\], instanceRootNodeId\[(\d+)\]", graph)
        owned = {key for key, (_, name, _) in nodes.items() if re.fullmatch(r"WindowScene_echovalley\d*", name)}
        prev = -1
        while len(owned) != prev:
            prev = len(owned)
            owned.update(key for key, (parent, _, _) in nodes.items() if parent in owned)
            owned.update(key for key, root in instances if root in owned and key in nodes)
        self.layers = sorted({nodes[key][1] for key in owned if nodes[key][2] == "1"
                              and re.fullmatch(r"[\w. /\[\]#:-]+", nodes[key][1])})
        buffers = [name for name in self.layers if name.startswith("ShellAssistantAnco_")]
        if buffers:
            self.layers = buffers

    def sample(self):
        screen = re.search(r"activeMode:.*?refreshRate=([\d.]+)", self.dump("screen"))
        composer = [int(n) for n in re.findall(r"(?m)^\s*(\d{12,})\s*$", self.dump("composer fps"))]
        result = {"hostReadAt": datetime.datetime.now().isoformat(timespec="milliseconds"),
                  "panelHz": float(screen[1]) if screen else None, "composerNs": composer, "layers": {}}
        for name in self.layers:
            try:
                raw = self.dump(name + " fps")
            except subprocess.CalledProcessError:
                result.setdefault("unavailableLayers", []).append(name)
                continue
            pairs = [(int(a), int(b)) for a, b in re.findall(r"(?m)^\s*(\d+):(\d+)\s*$", raw)]
            if pairs:
                result["layers"][name] = pairs
        return result


def summarize(samples, bounds=None):
    """Exclude the rolling compositor history that predates the first poll."""
    count = {}
    for s in samples:
        if bounds and (not s["composerNs"] or not bounds[0] <= max(s["composerNs"]) <= bounds[1]):
            continue
        key = s.get("panelHz")
        count[key] = count.get(key, 0) + 1
    def rate(ns):
        marks = sorted(set(ns))
        if len(marks) < 2:
            return None
        gaps = [b - a for a, b in zip(marks, marks[1:])]
        floor, left = None, 0
        for i, stamp in enumerate(marks):
            if stamp - marks[0] < 1000000000:
                continue
            while marks[left] < stamp - 1000000000:
                left += 1
            floor = i - left if floor is None else min(floor, i - left)
        return {"unique": len(marks), "fps": round(1e9 * len(gaps) / sum(gaps), 2),
                "p95Ms": round(sorted(gaps)[(95 * len(gaps) + 99) // 100 - 1] / 1e6, 2),
                "minOneSecond": floor, "worstMs": round(max(gaps) / 1e6, 2)}
    screens, layers = set(), {}
    lower = bounds[0] if bounds else next((max(s["composerNs"]) for s in samples if s["composerNs"]), None)
    upper = bounds[1] if bounds else max((max(s["composerNs"]) for s in samples if s["composerNs"]), default=0)
    for s in samples:
        if not s["composerNs"]:
            continue
        screens.update(t for t in s["composerNs"] if lower <= t <= upper)
        for name, pairs in s["layers"].items():
            layers.setdefault(name, set()).update(b for _, b in pairs if lower <= b <= upper)
    return {"panelSamples": count, "composer": rate(screens),
            "layers": {name: {"secondTimestamp": rate(marks), "matchesComposer": len(marks & screens),
                              "matchedFrames": rate(marks & screens)}
                       for name, marks in layers.items()}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hdc", default="hdc")
    parser.add_argument("--seconds", type=float, default=20)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    trace = SurfaceTrace(args.hdc)
    trace.find_layers()
    if not trace.layers:
        parser.error("Keep the Echo Valley game in the foreground during capture.")
    start = time.monotonic()
    samples = []
    while time.monotonic() - start <= args.seconds:
        samples.append(trace.sample())
        time.sleep(.4)
    summary = summarize(samples)
    args.output.write_text(json.dumps({"summary": summary, "samples": samples}, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
