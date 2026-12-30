"""Open this exact Unity project in Play Mode and serve its local legacy road."""
from pathlib import Path
from contextlib import contextmanager
from datetime import datetime
from functools import partial
import argparse
import os
import subprocess
import threading

from launch import HOST, ROOT, ValleyServer, GameFiles, same_build, same_launch

GAME=ROOT/'game'
PROJECT=ROOT/'Tide'
VERSION='6000.3.30f1'
PORT=8765

def unity():
    options=[
        Path(os.environ.get('MILKWA_UNITY','')),
        Path(r'E:\Development\MilkwaXR-Tools')/('Unity-'+VERSION)/'Editor/Unity.exe',
        Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'Unity/Hub/Editor'/VERSION/'Editor/Unity.exe',
        ROOT/'valley/node_modules/.tide/U6/Editor/Unity.exe',
    ]
    for file in options:
        if file.is_file() and file.name.lower()=='unity.exe':
            return file.resolve()
    raise SystemExit('未找到 Unity '+VERSION+'，请用 Unity Hub 打开 Tide 文件夹。也可以设置 MILKWA_UNITY 指向 Unity.exe。')

@contextmanager
def road():
    try:
        server=ValleyServer((HOST,PORT),partial(GameFiles,directory=str(GAME)))
    except OSError:
        if not same_build(PORT,GAME) or not same_launch(PORT,GAME):
            raise SystemExit('本地端口 8765 已由其他程序使用。可直接用 Unity Hub 打开 Tide，旧谷路口需同版本的本地服务。')
        yield
        return
    with server:
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            yield
        finally:
            server.shutdown()
            thread.join()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true',help='核对安装目录、场景和旧道服务后退出')
    a=parser.parse_args()
    editor=unity()
    if not (PROJECT/'Assets/Scenes/EchoValley.unity').is_file():
        raise SystemExit('找不到风起千屿的试玩场景。请从完整的项目目录启动。')
    with road():
        if not same_launch(PORT,GAME) or not same_build(PORT,GAME):
            raise SystemExit('本机游戏文件与服务不一致。请先重建电脑同步版。')
        print('Unity',VERSION,'·',editor,flush=True)
        if a.check:return
        if (PROJECT/'Temp/UnityLockfile').exists():
            print('若项目已在运行，请在编辑器顶部选择【风起千屿 → 进入试玩】。关闭此窗口会结束本次启动的旧谷服务。',flush=True)
        log=PROJECT/'Builds'/datetime.now().strftime('play-%Y%m%d-%H%M%S-%f.log')
        log.parent.mkdir(parents=True,exist_ok=True)
        print('试玩时请保留此窗口，以便通过东岭进入原来的故事。',flush=True)
        result=subprocess.run([str(editor),'-projectPath',str(PROJECT),'-force-d3d11',
                               '-logFile',str(log),
                               '-executeMethod','Milk.Tide.TideCheck.Launch'],cwd=PROJECT)
        raise SystemExit(result.returncode)

if __name__=='__main__':main()
