"""Encode the unaltered chronological Unity Editor captures from TideCheck.Reel."""
from pathlib import Path
import argparse
import csv
import shutil
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[3]
FRAMES=ROOT/'Tide/Builds/PlayCheck/Motion'

def roster_chapters(folder):
    with (folder/'chapters.tsv').open(encoding='utf-8',newline='') as source:
        rows=list(csv.DictReader(source,delimiter='\t'))
    if len(rows) not in (13,25) or len({row['id'] for row in rows})!=len(rows):
        raise ValueError('Expected 13 active or 25 archived travelers in chapters.tsv')
    chapters=[';FFMETADATA1']
    for number,row in enumerate(rows):
        start=number*180
        boundaries=tuple(int(row[key]) for key in ('portrait','move','combat','end'))
        if boundaries!=(start,start+32,start+98,start+180):
            raise ValueError(f'Invalid frame boundaries for {row["id"]}: {boundaries}')
        title=f'{row["name"]} · {row["id"]}'
        for special in '\\=;#':
            title=title.replace(special,'\\'+special)
        chapters.extend(['[CHAPTER]','TIMEBASE=1/30',f'START={start}',f'END={start+180}',f'title={title}'])
    return '\n'.join(chapters)+'\n'

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('target',type=Path)
    parser.add_argument('--roster',action='store_true',help='Encode 13 active travelers or an archived 25-traveler take')
    parser.add_argument('--frames',type=Path,help='Existing PlayCheck capture folder in a separate build project')
    args=parser.parse_args()
    source=args.frames or (FRAMES.with_name('MotionRoster') if args.roster else FRAMES)
    chapter_text=roster_chapters(source) if args.roster else ''
    count=chapter_text.count('[CHAPTER]')*180 if args.roster else 972
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg=get_ffmpeg_exe()
    missing=[i for i in range(count) if not (source/f'{i:04d}.jpg').is_file()]
    if missing:raise FileNotFoundError(f'Missing motion frames {missing[:10]}')
    args.target.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as temp:
        metadata=[]
        if args.roster:
            chapters=Path(temp)/'chapters.ffmetadata'
            chapters.write_text(chapter_text,encoding='utf-8')
            metadata=['-f','ffmetadata','-i',str(chapters),'-map','0:v:0','-map_chapters','1']
        subprocess.run([ffmpeg,'-n','-loglevel','error','-framerate','30','-i',str(source/'%04d.jpg'),*metadata,
                        '-frames:v',str(count),'-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
                        '-c:v','libx264','-threads','5','-crf','16','-pix_fmt','yuv420p','-an',
                        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart',
                        str(args.target)],check=True)
    check=subprocess.run([ffmpeg,'-v','error','-xerror','-i',str(args.target),'-progress','pipe:1',
                           '-f','null','-'],capture_output=True,check=True,text=True)
    frames=[line for line in check.stdout.splitlines() if line.startswith('frame=')][-1]
    if int(frames.partition('=')[2])!=count:raise RuntimeError(frames)
    print(args.target,args.target.stat().st_size,f'bytes {count} frames {count/30:.2f}s')

if __name__=='__main__':main()
