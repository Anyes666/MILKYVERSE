from pathlib import Path
import csv
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
CACHE = ROOT / 'valley/node_modules/.tide/catalog'
OUT = ROOT / 'game/assets/tide/catalog'
REPORT = ROOT / 'verification/valley/tide/catalog'
SRC = ROOT / '角色资产'
RESIDENTS = ['潮酷少女','可爱熊猫','蓝羽飞鹦','灵动企鹅','龙虾鹅宝','暖棕萌猫','深海精灵','未来战士','星际机器人']
FILES = {}
with (SRC/'模型参数.csv').open(encoding='utf-8-sig', newline='') as stream:
    for row in csv.DictReader(stream):
        file = SRC / row['主文件'].replace(chr(92),'/')
        if file.suffix == '.glb':
            key = int(file.stem[-4:]) if file.parent.name!='世界角色' else 2001+RESIDENTS.index(file.stem)
            assert key not in FILES
            FILES[key] = file
assert len(FILES)==75
for path in (CACHE,OUT,REPORT):
    path.mkdir(parents=True, exist_ok=True)
TARGETS = {1896:24000,1930:24000,1865:17600,1910:17600,1929:15700,1934:15200,1897:17200,1860:16600,1946:13500}
DEFAULTS = {'人物':13300,'生物':11200,'机甲':13200,'载具':10800,'道具':8000,'武器':8400}
if __name__=='__main__':
    for key in (map(int,sys.argv[1:]) if len(sys.argv)>1 else dict.fromkeys([*TARGETS,*FILES])):
        src=FILES[key]
        index=CACHE/f'{key}.idx'
        if key>=2000 or (index.exists() and index.stat().st_mtime>=max(
                src.stat().st_mtime,(HERE/'reduce.mjs').stat().st_mtime,Path(__file__).stat().st_mtime)):
            continue
        subprocess.run(['node',str(HERE/'reduce.mjs'),str(src),str(key),str(TARGETS.get(key,DEFAULTS[src.parent.name]))],check=True)

