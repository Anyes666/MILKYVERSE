"""Rebuild selected IDs or all 75 models. Originals are read-only."""
import os
import sys
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
sys.dont_write_bytecode=True
from sources import FILES
from compact import compact,needs_compaction
from motion import Rig,HEAD,HEIGHT,whale,keeper,large_beast,mantis,ray,bird,field_animal
from perform import person,bell,automaton
from mechanisms import fitting,vehicle
from resident import resident
from drills import DRILLS,add_drill

def build(k):
    if k>=2000:
        return resident(k)
    if needs_compaction(k):
        compact(k)
    job={1897:bell,1865:mantis,1860:large_beast,1910:large_beast,1930:keeper,1896:whale,1934:bird,1929:ray}.get(
        k,{'人物':person,'机甲':automaton,'生物':field_animal,'道具':fitting,'武器':fitting,'载具':vehicle}[FILES[k].parent.name])
    model=Rig(k,HEIGHT[k],2 if k==1896 else 1,HEAD.get(k,0))
    job(model)
    if k in DRILLS:
        add_drill(model)
    return model.finish()

if __name__=='__main__':
    for k in (list(map(int,sys.argv[1:])) or sorted(FILES)):
        build(k)

