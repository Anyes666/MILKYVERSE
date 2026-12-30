"""Render local synthetic game voices only. Uses the same instruments as the old valley."""
from pathlib import Path
import sys, os, json, time, shutil
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'valley/art/starfall'))
HERE = Path(__file__).resolve().parent
DEST = ROOT/'valley/node_modules/.tide/voice14'
CAST = json.loads((HERE/'lines.json').read_text(encoding='utf-8-sig'))
NEW = {
 'tide_hammer':(233,'爽朗的年轻女铁匠，结实明亮，干脆有爆发力，短句带着自信的笑，战斗喊招。','看锤！这回我要把星星钉上去！大家可要站稳了！'),
 'tide_swift':(268,'干练年轻的女邮差，清亮灵巧，说话飞快，带一点俏皮，像在高处迎着风招呼朋友。','借个道！这封信今天一定要送到！纸燕，迎风去！'),
 'tide_petal':(202,'典雅沉着的成年花灯师，女中音柔润通透，稳重有力量，像在舞台上清晰地发号施令。','花灯起！照亮长街，落花映成幕！放心，有我在。'),
 'tide_reel':(249,'元气十足的成年女性，明朗而亲切，欢快有弹性的中高音，带一点得意的小笑，情绪昂扬。','上钩啦！还想跟我比力气？收线，别想溜！'),
}

def design():
    from argparse import Namespace
    import cast_voices as cv
    # The reference designer uses only written directions and an explicit target pitch.
    cv.ROLES.update(NEW)
    cv.main(Namespace(keys=list(NEW),trials=[1],device='cuda:0'))

def record():
    import dubbing as d
    jobs=[]
    dest=DEST/'raw'
    dest.mkdir(exist_ok=True,parents=True)
    d.CONFIG=DEST/'voice.yaml'
    for i,(actor,lines) in enumerate(CAST.items()):
        ref,speed=d.CAST.get(actor,(1,1.02))
        if not (d.WORK/'takes'/f'{actor}-{ref}.wav').exists():continue
        names=['a','1','b']
        if sys.argv[1:]==['extras']:
            if actor not in 'aban aster dune eve frog luna mio peach serenna shiori tide_hammer tide_petal verna volt ember'.split():continue
            names=['c','d']
            lines=['嘿呀！','哈！接招！']
        for j,t in enumerate(lines):
            cue=actor+'_'+names[j]
            if len(sys.argv)>1 and sys.argv[1]!='extras' and cue not in sys.argv[1:]:continue
            path=dest/(cue+'.wav')
            if path.exists():continue
            jobs.append((cue,dict(actor=actor,text=t),path,ref,round(speed*(1.045 if j==1 else 1.12),3),8401+i*83+j*19+int(os.getenv('TIDE_SEED','0')),t))
    print('Takes',len(jobs),flush=True)
    if jobs:d.record(jobs,'v2Pro')
if __name__=='__main__':
    if sys.argv[1:]==['design']:design()
    else:record()
