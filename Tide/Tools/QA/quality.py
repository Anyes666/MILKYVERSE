"""Compare alternating Android quality settings from the same return point.
Run after android.py on the QA AVD with stats on, fine detail and a 60 FPS cap.
"""
from pathlib import Path
import argparse
import statistics
from android import Device


def test(path):
    d=Device(path)
    for i in range(4):
        level='light' if i%2 else 'fine'
        d.snapshot('field-'+str(i))
        d.measure()  # exclude the interval containing screencap
        samples=[d.measure() for _ in range(7)]
        for s in samples:
            assert (s['x'],s['z'],s['yaw'],s['actor'])==(0,-21,0,23),s
        d.emit('sample',quality=level,median=statistics.median(s['fps'] for s in samples),
               readings=[s['fps'] for s in samples])
        if i==1:
            d.tap(2124,76)
            d.snapshot('light-photo')
            d.tap(2324,76)
            d.tap(2222,76)
            d.tap(2211,76)
            d.snapshot('light-portrait',.94)
            d.tap(2324,76)
            d.snapshot('light-resume')
            d.measure()
        d.tap(2324,76)
        d.snapshot('settings-'+str(i),.1)
        d.tap(1140,649)
        d.tap(1716,234,1.6)
    d.snapshot('fine-resume')
    d.report()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    test(parser.parse_args().out)
