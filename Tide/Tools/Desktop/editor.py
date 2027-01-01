"""Open this exact Unity project in Play Mode."""
from pathlib import Path
from datetime import datetime
import argparse
import os
import subprocess

from launch import ROOT

PROJECT=ROOT/'Tide'
VERSION='6000.3.30f1'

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

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true',help='核对安装目录和场景后退出')
    a=parser.parse_args()
    editor=unity()
    if not (PROJECT/'Assets/Scenes/EchoValley.unity').is_file():
        raise SystemExit('找不到风起千屿的试玩场景。请从完整的项目目录启动。')
    print('Unity',VERSION,'·',editor,flush=True)
    if a.check:return
    if (PROJECT/'Temp/UnityLockfile').exists():
        print('若项目已在运行，请在编辑器顶部选择【风起千屿 → 进入试玩】。',flush=True)
    log=PROJECT/'Builds'/datetime.now().strftime('play-%Y%m%d-%H%M%S-%f.log')
    log.parent.mkdir(parents=True,exist_ok=True)
    result=subprocess.run([str(editor),'-projectPath',str(PROJECT),'-force-d3d11',
                           '-logFile',str(log),
                           '-executeMethod','Milk.Tide.TideCheck.Launch'],cwd=PROJECT)
    raise SystemExit(result.returncode)

if __name__=='__main__':main()
