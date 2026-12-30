"""Compare equivalent activity windows before and after the final APK build."""
from pathlib import Path
import json
from statistics import median

ROOT = Path(__file__).resolve().parents[3] / 'verification/valley/return12/android'


def summarize(windows):
    if not windows:
        return None
    p95 = [s['p95Ms'] for s in windows]
    totals = {k: sum(s[k] for s in windows) for k in
              ('seconds', 'n', 'battleFrames', 'over33', 'over50', 'over100', 'distance')}
    return dict(windows=len(windows), fps=totals['n'] / totals['seconds'],
                medianP95ms=median(p95), worstP95ms=max(p95),
                maxMs=max(s['maxMs'] for s in windows), **totals,
                start=[windows[0]['x0'], windows[0]['z0']],
                end=[windows[-1]['x1'], windows[-1]['z1']],
                stamps=[s['stamp'] for s in windows])


def read_run(folder):
    entries = []
    for line in (folder / 'unity.log').read_text(encoding='utf8').splitlines():
        stamp, label, payload = line.partition(' TIDE FRAME ')
        if not label:
            continue
        w = json.loads(payload)
        if w['reason'] == 'interval' and w['cap'] == 60 and not w['light']:
            assert (w['width'], w['height']) == (2400, 1080)
            entries.append(dict(w, stamp=stamp))
    # Use only the first excursion through the three gates. Later visits to
    # the same streets for room checks have different starting conditions.
    first_sea = next(i for i, s in enumerate(entries) if s['zone'] == 'Sea')
    first_isles = next(i for i, s in enumerate(entries) if s['zone'] == 'Isles')
    main = [s for s in entries[:first_sea] if s['zone'] == 'Pier' and not s['battleFrames']]
    travel = [s for s in main if s['distance'] >= 25]
    hike = [s for s in entries[:first_isles] if s['zone'] == 'Pier' and s['distance'] >= 25]
    # Boundaries rarely coincide with frame windows. Compare complete
    # windows whose spatial midpoint lies in the selected x range.
    pass_windows = [s for s in hike if -172 <= (s['x0'] + s['x1'])/2 <= -87]
    result = {
        'camp_first': summarize([s for s in main if s['distance'] < .05 and
                                 abs(s['x0'] + 497) < .1 and s['turn'] < .1][:1]),
        'hike': summarize(hike),
        'east_pass': summarize(pass_windows),
        'travel': summarize(travel),
        # The final build switched party members before a full battle interval
        # closed in the first match. Include the repeat visit with the same hero.
        'battle': summarize([s for s in entries if s['zone'] == 'City' and
                             s['actor'] == 23 and s['battleFrames'] == s['n']]),
        'partial_battle': summarize([s for s in entries[:first_sea] if s['zone'] == 'City'
                                     and 0 < s['battleFrames'] < s['n']]),
    }
    return result


if __name__ == '__main__':
    report = {name: read_run(folder) for name, folder in
              [('second', ROOT), ('final', ROOT/'final')]}
    for name, rows in report.items():
        for key, data in rows.items():
            if data:
                print(name, key, data['windows'], round(data['fps'], 2), round(data['medianP95ms'], 2),
                      round(data['worstP95ms'], 2), round(data['maxMs'], 2), data['start'], data['end'])
    (ROOT / 'final/comparison.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf8')
