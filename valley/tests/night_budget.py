"""Approximate retained user-side space, including ignored files and test captures.
Use NT creation *or* modification time so copied files retaining old mtimes count.
Conservatively count the full size of touched originals as well, no deductions.
"""
from collections import Counter
import os, stat, sys, json
from datetime import datetime, timezone
from pathlib import Path

project = Path(__file__).resolve().parents[2]
studio = Path(os.environ.get('VOICE_STUDIO',r'E:\VoiceStudio'))
start = datetime.fromisoformat('2026-12-26T15:17:58+00:00')
budget = 120*10**9
size, blocks, count, missing, links = Counter(), Counter(), Counter(), Counter(), Counter()
def measure(folder: Path, tag: str, depth: int):
    try:
        with os.scandir(folder) as entries:
            for entry in entries:
                bucket = tag+'/'+entry.name if depth>0 and entry.is_dir(follow_symlinks=False) else tag
                try:
                    st = entry.stat(follow_symlinks=False)
                    if entry.is_symlink() or getattr(st, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                        links[tag]+=1
                        continue
                    if entry.is_dir(follow_symlinks=False):
                        measure(Path(entry.path),bucket,depth-1)
                    elif max(getattr(st,'st_birthtime',st.st_ctime),st.st_mtime)>=start.timestamp() or tag.startswith('项目/valley/node_modules/.starfall'):
                        size[bucket]+=st.st_size
                        blocks[bucket]+=(st.st_size+4095)//4096*4096
                        count[bucket]+=1
                except OSError:
                    missing[tag]+=1
    except OSError:
        missing[tag]+=1

if __name__=='__main__':
    measure(project,'项目',4)
    if studio.exists():measure(studio,'本机语音目录',0)
    groups=Counter()
    for name,n in size.items():
        if name.startswith('项目/valley/node_modules/.starfall'):
            key='/'.join(name.split('/')[:5])
        elif name.startswith('项目/valley'):
            key='/'.join(name.split('/')[:3])
        else:
            key='/'.join(name.split('/')[:2])
        groups[key]+=n
    report=dict(startUtc=start.isoformat(),asOfUtc=datetime.now(timezone.utc).isoformat(),
        estimate='项目目录与本机语音目录。创建或修改过的文件按全长计，另包括整个项目临时工作目录。未计系统文件、内存及通用缓存。跳过符号链接和联接点。按 4 KiB 取整是参考值。', budgetBytes=budget,
        files=sum(count.values()),logicalBytes=sum(size.values()),rounded4kBytes=sum(blocks.values()),
        skippedLinks=sum(links.values()),unavailable=sum(missing.values()),groups=dict(groups.most_common()))
    target=project/'verification/valley/starfall/空间核查.json'
    if '--write' in sys.argv:target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(str(report['files'])+' files, %.3f GB / %.3f GB (4k blocks), %d links skipped, %d unavailable'%(
        report['logicalBytes']/1e9,report['rounded4kBytes']/1e9,report['skippedLinks'],report['unavailable']))
    for name,n in groups.most_common(14):print('%6.2f GB '%(n/1e9)+name)
    if report['rounded4kBytes']>budget:sys.exit(1)
