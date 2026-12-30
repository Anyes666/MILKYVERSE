"""Render all four game GLBs in one pass. No in-game data or warmed saves."""
import argparse
import base64
import json
import subprocess
from imageio_ffmpeg import get_ffmpeg_exe

from studio import CACHE, OUT, studio, write

TAKES=[
    ('待机','Idle',0,1.5),('起步','Start',45,.18),('走路','Walk',90,2.58),
    ('跑步','Run',180,1.68),('冲刺','Sprint',-45,1.84),('急转','TurnL',180,.26),
    ('冲刺','Sprint',90,1.38),('反向','TurnR',180,.26),('制动','Stop',90,.30),
    ('回稳','Idle',0,.8),('普攻第一击','JabL',-45,.625),('普攻第二击','JabR',-45,.71),
    ('普攻第三击','Bash',-45,.96),('蓄力','Charged',90,.65),('战技','Slam',0,.92),
    ('爆发','Burst',-45,1.67),('闪避','Evade',90,.42),('受击','Hurt',0,.27),('跳跃','Jump',-45,1.08),
    ('滑翔','Glide',180,2.8),('攀爬','Climb',90,1.18),('驾驶','Drive',90,1.7),
    ('轻敲','Knock',-45,.65),('分享','Offer',0,1.15),('品尝','Taste',0,2.),
    ('招呼','Greet',0,1.35),('迎接','Welcome',-45,2.55),('舞步','Groove',0,3.24),
    ('摆臂与落脚','Sprint',90,.46,True),('举锤与托柄','Charged',45,.65,True)
]


def record(proof):
    fps=30
    destination=CACHE if proof else OUT
    video=destination/'playback.mp4'
    with studio('playback') as page:
        actors=page.evaluate('()=>window.setup()')
        if len(actors)!=4 or any(len(a['clips'])!=26 for a in actors):
            raise ValueError('Missing actor or animation')
        print([(a['bones'],a['meshes'],a['shader']) for a in actors],flush=True)
        rows=[]
        if not proof:
            proc=subprocess.Popen([get_ffmpeg_exe(),'-v','error','-y','-f','image2pipe','-framerate',str(fps),
                '-vcodec','mjpeg','-i','pipe:0','-an','-threads','2','-c:v','libx264','-crf','18',
                '-pix_fmt','yuv420p','-movflags','+faststart',str(video)],stdin=subprocess.PIPE)
        try:
            for i,(title,clip,angle,duration,*slower) in enumerate(TAKES):
                speed=.25 if slower else 1.
                count=round(duration*fps/speed)
                print(i,clip,count,flush=True)
                rows.append(dict(clip=clip,angle=angle,frames=count,speed=speed))
                for j in ([int(count*.4)] if proof else range(count)):
                    options=dict(title=title,clip=clip,angle=angle,t=j*speed/fps,
                                 loop=clip in ('Idle','Walk','Run','Sprint'),slow=bool(slower))
                    data=page.evaluate('options=>window.frame(options)',options)
                    if proof:write(CACHE/f'pose-{i:02d}.jpg',data)
                    else:proc.stdin.write(base64.b64decode(data.split(',')[1]))
        finally:
            if not proof:
                proc.stdin.close()
                if proc.wait():raise RuntimeError('video encode failed')
        if not proof:
            info=dict(fps=fps,width=1440,height=516,actors=actors,takes=rows)
            (OUT/'playback.json').write_text(json.dumps(info,indent=2)+'\n',encoding='utf8')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--proof',action='store_true')
    record(parser.parse_args().proof)
