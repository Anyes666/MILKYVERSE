"""Check valley entry and keepsakes in the built game with three fresh QA slots.

Use one disposable Chrome page, ordinary inputs and the read-only trial output.
The title immediately skips to the adventure with a trial query. Visit the
ordinary title and carry a QA slot through a guarded redirect of its event link.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import hypot
from time import monotonic
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

from outings_browser import BASE, GAME, ROOT, SNAP, check, fingerprint


DATABASE_PREFIX = "milkwa.echo-valley.qa."
BOOK_PREFIX = "echo-valley.gust.v1."
OUTING_PREFIX = "echo-valley.outings.v1."
FROG = {"character": "frog", "active": "frog", "order": ["frog"], "unlocked": ["frog"]}
READ_SAVE = """async name => {
  if (!(await indexedDB.databases()).some(db => db.name === name)) return null;
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('adventure', 'readonly').objectStore('adventure').get('main');
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}"""


def build():
    identity = fingerprint()
    for name in ("index.html", "journeyMenu.js", "title.css"):
        identity[name] = sha256((GAME / name).read_bytes()).hexdigest()
    return identity


def player(state):
    party = state["party"]
    return {
        "character": state.get("character", party["active"]),
        "active": party["active"],
        "order": party["order"],
        "unlocked": party["unlocked"],
    }


def record_fields(state):
    return {
        "identity": player(state),
        "opened": state["opened"],
        "stones": state["stones"],
        "fruit": state["fruit"],
        "won": state["won"],
    }


def coords(state):
    return [state["x"], state["z"]]


class Paths:
    def __init__(self, page, out, report, started, quality):
        self.page = page
        self.out = out
        self.report = report
        self.started = started
        self.quality = quality
        self.slots = report["slots"]
        self.slot = self.slots["A"]
        self.title_target = None
        self.stage = "starting"
        self.page.set_default_timeout(18000)
        self.page.on("pageerror", lambda error: report["errors"].append(str(error)))
        self.page.on("console", lambda msg: report["errors"].append(msg.text[:400])
                     if msg.type == "error" else None)
        self.page.on("response", lambda res: report["errors"].append([res.status, res.url])
                     if res.status >= 400 else None)
        # Abort any adventure document that could select a regular save. The
        # title's unparameterized event link is redirected once to its QA slot.
        self.page.route("**/game/adventure.html*", self.guard)

    def guard(self, route):
        url = route.request.url
        query = parse_qs(urlsplit(url).query)
        if query.get("trial") == ["play"] and query.get("slot") == [self.slot]:
            route.continue_()
        elif url == self.title_target:
            self.title_target = None
            route.fulfill(status=302, headers={"location": self.url("adventure.html", "breeze")})
        else:
            self.report["errors"].append(f"Blocked adventure navigation to {url}")
            route.abort()

    def url(self, document="", event=None):
        query = {"trial": "play", "slot": self.slot, "quality": self.quality}
        if event:
            query["event"] = event
        return ROOT + document + "?" + urlencode(query)

    def save_report(self):
        self.report["seconds"] = round(monotonic() - self.started, 2)
        (self.out / "proof.json").write_text(
            json.dumps(self.report, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def note(self, event, **facts):
        self.report["checks"].append({"event": event, **facts})
        self.save_report()
        print(event, flush=True)

    def status(self):
        return self.page.evaluate("() => " + SNAP)

    def wait(self, condition, timeout=30000):
        expression = "() => {const s=" + SNAP + ", v=s.breeze, g=v?.play, o=s.outing;return (" + condition + ");}"
        self.page.wait_for_function(expression, timeout=timeout)

    def photo(self, name):
        self.page.screenshot(path=self.out / (name + ".jpg"), quality=94)

    def click(self, selector):
        self.page.locator(selector + ":visible").last.click()

    def button(self, action):
        return self.page.locator(f'#gust [data-bz="{action}"]:visible').last

    def press(self, key):
        self.page.keyboard.press(key)

    def shelf(self, scene=None):
        wanted = "" if scene is None else f"&&v.n==={scene}"
        self.wait("v?.ready&&!v.broken&&v.page==='foyer'&&v.mute" + wanted, timeout=65000)
        expect(self.button("start")).to_be_enabled()
        data = self.status()["breeze"]
        check(not data["temporary"], "collection store was unavailable", data)
        return data

    def world(self):
        expect(self.page.locator("#hud")).to_be_visible(timeout=65000)
        self.wait("s.worldReady&&!v&&!o?.id")
        expect(self.page.locator("#gust")).to_have_count(0)
        return self.status()

    def stored(self, prefix, slot=None):
        key = prefix + DATABASE_PREFIX + (slot or self.slot)
        return self.page.evaluate("k => JSON.parse(sessionStorage.getItem(k) || '{}')", key)

    def stored_save(self, slot=None):
        return self.page.evaluate(READ_SAVE, DATABASE_PREFIX + (slot or self.slot))

    def assert_stores(self, expected):
        books = {name: self.stored(BOOK_PREFIX, slot) for name, slot in self.slots.items()}
        check(books == expected, "isolated books", books, expected)
        databases, storage = self.page.evaluate(
            "() => Promise.all([indexedDB.databases().then(x => x.map(db => db.name)),Object.keys(sessionStorage)])"
        )
        slots = [DATABASE_PREFIX + name for name in self.slots.values()]
        check(all(any(db == name or db.startswith(name + ".") for name in slots) for db in databases),
              "unexpected adventure database", databases)
        check(all(any(key.endswith(name) for name in slots) for key in storage if DATABASE_PREFIX in key),
              "unexpected trial storage key", storage)
        return books

    def walking(self, companion):
        self.press("u")
        self.click(f'.walk-spread [data-who="{companion}"]')
        expect(self.page.locator(f'.walk-spread[data-walk="{companion}"]')).to_be_visible()

    def move(self, *keys, duration=570, until=None):
        keyboard = self.page.keyboard
        for key in keys:
            keyboard.down(key)
        try:
            if until:
                self.wait(until, timeout=14000)
            else:
                self.page.wait_for_timeout(duration)
        finally:
            for key in reversed(keys):
                keyboard.up(key)

    def movable(self, origin, label):
        here = self.world()
        check(record_fields(here) == record_fields(origin), label, record_fields(here), record_fields(origin))
        check(here["model"] == origin["model"] == "frog" and "frog" in here["visibleActors"],
              "wrong valley model", here["model"], here["visibleActors"])
        check(hypot(*(a - b for a, b in zip(coords(here), coords(origin)))) < 0.6,
              "unexpected position on returning", coords(here), coords(origin))
        for direction in ("s", "d"):
            self.move(direction)
            after = self.world()
            distance = hypot(*(a - b for a, b in zip(coords(after), coords(here))))
            if distance > 0.28:
                break
        check(distance > 0.28, "movement remained locked", label, coords(here), coords(after))
        self.note(label, origin=coords(origin), returned=coords(here), moved=coords(after),
                  movement=round(distance, 3), **record_fields(after))

    def entry_paths(self):
        self.stage = "fresh adventure and U/walking path"
        self.page.goto(self.url("adventure.html"), wait_until="domcontentloaded")
        origin = self.world()
        check(player(origin) == FROG and origin["revision"] == 0, "not a fresh valley slot", player(origin))
        check(self.stored_save() is None and not self.stored(BOOK_PREFIX) and not self.stored(OUTING_PREFIX),
              "fresh slot already had progress", self.slot)
        self.walking("mio")
        self.click('[data-walk-action="breeze"]')
        entry = self.shelf(1)
        check(entry["count"] == 0 and player(self.status()) == FROG, "walking event affected player", entry)
        self.photo("01-u-companion-event")
        self.press("Escape")
        expect(self.page.locator("#gust")).to_have_count(0)
        expect(self.page.locator('.walk-spread:visible')).to_be_visible()
        self.press("Escape")
        self.movable(origin, "walking event returned to the menu and then playable valley")

        self.stage = "camp to Peach and field revisit"
        self.walking("peach")
        self.click('[data-walk-action="outing"]')
        self.wait("s.target==='stove0'&&o?.route==='peach'")
        self.move("w", "a", until="o?.near==='peach'")
        self.wait("o?.near==='peach'&&!o?.route&&s.target===null")
        self.press("y")
        self.wait("o?.id==='peach'&&o.actor")
        self.click('[data-keep="skip"]')
        self.click('[data-keep="answer1"]')
        self.wait("o?.id==='peach'&&o.page==='a'")
        check(self.stored(OUTING_PREFIX) == {"peach": 1}, "outing reply did not persist")
        self.press("Escape")
        self.wait("!o?.id&&o?.near==='peach'")
        expect(self.page.locator("#keepAfter")).to_be_visible()
        field = self.world()
        self.press("z")
        self.wait("o?.id==='peach'&&o.page==='later'&&o.actor")
        self.photo("02-field-revisit")
        self.click('#keepScene [data-keep="breeze"]')
        entry = self.shelf(3)
        check(entry["count"] == 0 and player(self.status()) == FROG, "field event affected player", entry)
        self.photo("03-field-revisit-event")
        self.button("back").click()
        expect(self.page.locator("#keepScene")).to_be_hidden()
        self.movable(field, "field revisit event returned directly to playable valley")
        check(self.stored(OUTING_PREFIX) == {"peach": 1} and not self.stored(BOOK_PREFIX),
              "entering or leaving the event changed a book")
        self.wait("s.revision>0")
        save = self.stored_save()
        check(save and record_fields(save) == record_fields(self.status()), "missing valley save", save)
        self.note("original valley identity still saved", revision=save["revision"], checkpoint=save["checkpoint"],
                  **record_fields(save))
        return record_fields(save)

    def title(self, label):
        self.slot = self.slots[label]
        self.page.goto(ROOT, wait_until="domcontentloaded")
        link = self.page.locator("#breezeBegin")
        expect(link).to_contain_text("兜住一阵风")
        href = urljoin(self.page.url, link.get_attribute("href"))
        expected = ROOT + "adventure.html?event=breeze"
        check(href == expected, "unexpected title destination", href, expected)
        self.title_target = href
        with self.page.expect_navigation(wait_until="domcontentloaded"):
            link.click()
        check(self.title_target is None and self.page.url == self.url("adventure.html", "breeze"),
              "title did not land on requested test slot", self.page.url)
        data = self.shelf(1)
        self.note("title event link", nickname=label, original=href, landed=self.page.url, count=data["count"])
        return data

    def complete(self, choice, weak=False):
        """Use the public aim assist and keyboard throw for five real rallies."""
        self.shelf(1)
        self.button("start").click()
        self.wait("v?.page==='intro'")
        self.button("skip").click()
        for i in range(5):
            self.wait(f"g?.at==={i}", timeout=8000)
            if i:
                self.wait("g?.drop!==undefined", timeout=4500)
                drop = self.status()["breeze"]["play"]["drop"]
                self.page.mouse.click(drop["x"], drop["y"])
            self.wait("g?.load", timeout=7000)
            pick = choice if i == 4 else 1
            check(self.status()["breeze"]["play"]["last"] == (i == 4), "unexpected final rally", i)
            self.page.wait_for_timeout(920 if weak else 190)
            self.press(f"Digit{pick}")
            self.wait(f"g?.held==={pick}&&g.shot==={pick}", timeout=4000)
            self.press("j")
            self.wait(f"g?.shots==={i + 1}", timeout=5000)
        self.wait("v?.page==='outro'", timeout=40000)
        self.button("skip").click()
        self.wait("v?.page==='prize'")
        result = self.status()["breeze"]["result"]
        check(result["choice"] == choice and result["throws"] == 5 and result["help"] == 5
              and result["stars"] in (1, 2) and result["score"] > 0, "unexpected assisted result", result)
        title = self.page.locator(".bz-award h2").inner_text()
        expect(self.page.locator(".bz-honours > b")).to_contain_text(str(result["score"]))
        self.photo(f"{self.slot[-1]}-branch{choice}-{'slow-replay' if weak else 'prize'}")
        self.button("shelf").click()
        self.shelf(1)
        self.note("finished the first scene", slot=self.slot, slow_replay=weak, keepsake=title, result=result)
        return {"score": result["score"], "stars": result["stars"]}

    def inspect_book(self, marks, shot):
        row = self.shelf(1)
        check((row["count"], row["stars"]) == (len(marks), sum(m["stars"] for m in marks.values())),
              "incorrect book counts", row, marks)
        expect(self.page.locator(".bz-collection > b")).to_have_text(f"{len(marks)} / 18")
        branches = self.button("scene1").locator("i")
        for key, flag in (("0", "data-left"), ("1", "data-right")):
            expect(branches).to_have_attribute(flag, str(key in marks).lower())
            gift = self.button("gift" + str(int(key) + 1))
            if key not in marks:
                expect(gift).to_be_disabled()
                continue
            expect(gift).to_be_enabled()
            gift.click()
            self.wait("v?.page==='album'")
            mark = marks[key]
            expect(self.page.locator(".bz-honours > b")).to_have_text(f'{mark["score"]} 最高分')
            expect(self.page.locator(".bz-stars")).to_have_attribute("aria-label", f'{mark["stars"]} 星')
            self.photo(f"{shot}-branch{int(key) + 1}-album")
            self.button("shelf").click()
            self.shelf(1)
        self.photo(shot)

    def collection_paths(self, identity):
        expected = dict(A={}, B={}, C={})
        for label, choices in (("A", [2, 1]), ("B", [1]), ("C", [2])):
            self.stage = f"slot {label} first title entry"
            entry = self.title(label)
            check(entry["count"] == 0, "a fresh slot inherited somebody else's collection", label, entry)
            if label == "A":
                check(record_fields(self.status()) == identity, "title entry changed valley progress")
            else:
                check(self.stored_save() is None and player(self.status()) == FROG,
                      "a fresh trial slot inherited valley progress", label)
            self.assert_stores(expected)
            for choice in choices:
                self.stage = f"slot {label} play choice {choice}"
                key = str(choice - 1)
                expected[label][key] = self.complete(choice)
                self.assert_stores(expected)
                if label == "A" and choice == 2:
                    self.stage = "slot A replays branch 2 with a lower score"
                    worse = self.complete(choice, weak=True)
                    check(worse["score"] < expected[label][key]["score"], "replay did not exercise lower score",
                          worse, expected[label][key])
                    self.assert_stores(expected)
                    self.inspect_book(expected[label], "a-best-survives-slower-run")
            self.stage = f"slot {label} browser reload"
            self.page.reload(wait_until="domcontentloaded")
            self.inspect_book(expected[label], f"{label.lower()}-reloaded")
            self.note("same-slot reload preserved marks, branch indicators and personal bests",
                      slot=label, books=self.assert_stores(expected))

        for label in ("A", "B", "C"):
            self.stage = f"slot {label} title round trip"
            self.title(label)
            self.inspect_book(expected[label], f"{label.lower()}-after-other-slots")
            self.note("title round trip after playing the other two slots", slot=label,
                      books=self.assert_stores(expected))
        check(record_fields(self.stored_save(self.slots["A"])) == identity
              and self.stored(OUTING_PREFIX, self.slots["A"]) == {"peach": 1},
              "earlier adventure or field reply content changed during isolated event runs")
        self.report["collections"] = expected


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quality", choices=("low", "medium", "high"), default="low")
    parser.add_argument("--paths-only", action="store_true", help="Check valley transitions without playing the collection runs.")
    args = parser.parse_args()
    started = monotonic()
    identity = build()
    token = uuid4().hex[:12]
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    out = BASE / "node_modules" / ".starfall" / "breeze-paths" / f"{stamp}-{identity['runtime/valley.js'][:9]}-{token}"
    out.mkdir(parents=True)
    print(out, flush=True)
    report = {
        "build": identity, "options": vars(args), "passed": False,
        "slots": {letter: f"breeze-paths-{token}-{letter.lower()}" for letter in ("A", "B", "C")},
        "title_method": "Click the actual built title link, then carry the QA query through one navigation redirect.",
        "scope": "Fresh QA saves and the trial's per-tab storage. Production title picker and persistence after closing Chrome are outside this test.",
        "errors": [], "checks": [],
    }
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", args=[
            "--enable-gpu", "--use-angle=d3d11", "--mute-audio",
            "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        ])
        context = browser.new_context(viewport={"width": 1280, "height": 720})
        test = Paths(context.new_page(), out, report, started, args.quality)
        try:
            original = test.entry_paths()
            if not args.paths_only:
                test.collection_paths(original)
            report["build_after"] = build()
            check(report["build_after"] == identity, "build changed during the run")
            check(not report["errors"], report["errors"])
            report["passed"] = True
        except Exception as error:
            report["failure"] = {"stage": test.stage, "url": test.page.url, "error": str(error)}
            try:
                report["failure"]["state"] = test.status()
                test.photo("failure")
            except Exception as observation:
                report["failure"]["capture_error"] = str(observation)
            raise
        finally:
            test.save_report()
            browser.close()
    print("PASS", report["seconds"], flush=True)


if __name__ == "__main__":
    main()
