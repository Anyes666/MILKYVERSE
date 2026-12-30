"""From the repository root run: python Tide/Tools/Icons/render.py

No network or game process required. Uses the same Python Playwright + local
Chrome as valley browser checks. Only these sources, HudArt PNGs and the
verification/hudart sheets belong to this tool.
"""
from base64 import b64decode, b64encode
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SRC = HERE / "svg"
PNG = ROOT / "Tide/Assets/Resources/HudArt"
TEST = ROOT / "verification/valley/tide/hudart"
HUD = """attack skill burst jump glide dash run interact party map options close
leave back sound mute camera eye whale flower bird home route star check reset
boss compass shield play swap dodge lock album flag""".split()
ART = {"crest": [512, 384], "divider": [1024, 128]}
# Optical alignment. E.g. the hammer's head is off-axis and the envelope
# carries a sparkle higher than its visual centre. Keep their tips clear.
FRAMING = {
    "icon-tide_hammer": (0, -6, 108), "icon-mouse": (-4, -8, 106),
    "icon-moss": (-2, -5, 105), "icon-tide_swift": (-1, -4, 103),
    "icon-verna": (-3, -3, 106), "icon-dune": (0, -3, 101),
    "eye": (-3, -3, 106), "glide": (-3, -3, 106), "whale": (-1, -3, 106),
    "skill": (0, -3, 102), "icon-shiori": (0, -3, 100),
}


def read(path):
    return path.read_text(encoding="utf-8-sig")


def write(path, data):
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def run(browser):
    page = browser.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", lambda route: route.abort())
    for src in ["glyphs.js", "spells.js", "raster.js"]:
        page.add_script_tag(content=read(HERE / src))
    catalog = {}
    for prefix in ["", "tide/"]:
        catalog.update(json.loads(read(ROOT / f"valley/art/{prefix}party-moves.json")))
    glyphs = page.evaluate("() => ({hud,spells})")
    assert sorted(HUD) == sorted(glyphs["hud"])
    assert len(catalog) == 25 and sorted(catalog) == sorted(glyphs["spells"])
    entries = {k: glyphs["hud"][k] for k in HUD}
    entries.update({f"icon-{k}": glyphs["spells"][k] for k in catalog})
    pngs = {}
    stats = {}
    for name in [*entries, *ART]:
        file = SRC / (name + ".svg")
        color = name in ART
        if not color:
            title = catalog[name[5:]]["skill"] if name.startswith("icon-") else name
            x, y, size = FRAMING.get(name, (0, 0, 100))
            svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {size} {size}" '
                   'width="192" height="192" fill="white" fill-rule="evenodd">\n'
                   f'  <title>{title}</title>\n  ' + entries[name].replace("><", ">\n  <") + "\n</svg>\n")
            write(file, svg.encode("utf8"))
        uri = "data:image/svg+xml;base64," + b64encode(file.read_bytes()).decode()
        width, height = ART.get(name, [192, 192])
        res = page.evaluate("render", [uri, width, height, color])
        out = PNG / (name + ".png")
        write(out, b64decode(res.pop("png").split(",")[1]))
        assert res["margin"] >= (1 if color else 12), (name, res)
        assert res["size"] == [width, height] and res["opaque"] > 100, (name, res)
        pngs[name] = "data:image/png;base64," + b64encode(out.read_bytes()).decode()
        stats[name] = res
    assert not errors, errors
    assert len(set(pngs.values())) == len(pngs), "Duplicate drawing detected"
    for proof in ["32px", "72px", "ornaments"]:
        data = page.evaluate("proofSheet", [proof, pngs, list(entries)])
        write(TEST / (proof + ".png"), b64decode(data.split(",")[1]))
    report = dict(chrome=browser.version, glyphs=len(entries), characters=len(catalog), files=stats)
    write(TEST / "audit.json", (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode())
    print(f"Exported {len(stats)} verified textures in Chrome {browser.version}")


if __name__ == "__main__":
    for dest in [SRC, PNG, TEST]:
        dest.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        try:
            run(chrome)
        finally:
            chrome.close()
