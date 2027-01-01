"""Reopen the verified local player on its own Android virtual device, without reinstalling."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import time

from launch import RELEASE_VERSION, ROOT

HOME=ROOT/'valley/node_modules/.tide/android'
NAME='EchoTideQA'
AVD=HOME/'avd'/(NAME+'.avd')
SERIAL='emulator-5584'
APP='game.milkwa.echovalley.tideunity'
ENTRY=APP+'/com.unity3d.player.UnityPlayerActivity'

def require(test,reason):
    if not test:raise SystemExit(reason)

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--sdk',type=Path,default=Path(r'D:\anzhuo'))
    cli.add_argument('--check',action='store_true',help='只检查本机配置，模拟器在运行时也核对应用。')
    a=cli.parse_args()
    sdk=a.sdk.resolve()
    adb=sdk/'platform-tools/adb.exe'
    launcher=sdk/'emulator/emulator.exe'
    for path in (adb,launcher,AVD/'config.ini',HOME/'avd'/(NAME+'.ini'),sdk/'system-images/android-36/google_apis/x86_64/system.img'):
        require(path.is_file(),'本机专用环境缺少 '+str(path))
    ini=(HOME/'avd'/(NAME+'.ini')).read_text('utf-8-sig')
    require(('path='+str(AVD)) in ini.splitlines(),'模拟器路径已经变更，未启动。')

    def bridge(*args,global_list=False,timeout=14):
        cmd=[str(adb)]
        if not global_list:cmd.extend(['-s',SERIAL])
        p=subprocess.run(cmd+list(args),capture_output=True,timeout=timeout,creationflags=subprocess.CREATE_NO_WINDOW)
        if args==('shell','pidof','-s',APP) and p.returncode==1 and not p.stderr.strip():return ''
        require(p.returncode==0,'安卓调试桥未响应。请确认模拟器已启动完成。')
        return p.stdout.decode('utf8','replace').strip()
    def state():
        for row in bridge('devices',global_list=True).splitlines():
            bits=row.split()
            if len(bits)>=2 and bits[0]==SERIAL:return bits[1]
        return ''
    def check_device():
        name=bridge('emu','avd','name').splitlines()[0].strip()
        actual=Path(bridge('emu','avd','path').splitlines()[0].strip()).resolve()
        require(name==NAME and actual==AVD.resolve(),'5584 端口正由其他模拟器使用，未向其发送游戏指令。')

    current=state()
    if not current:
        if a.check:
            print(NAME,'本地配置可用，当前未开机。')
            return
        print('正在启动风起千屿专用安卓模拟器。首次开机请稍候。',flush=True)
        env=os.environ.copy()
        env.update(ANDROID_HOME=str(sdk),ANDROID_SDK_ROOT=str(sdk),ANDROID_AVD_HOME=str(HOME/'avd'),
                   ANDROID_EMULATOR_HOME=str(HOME/'emulator'),ANDROID_USER_HOME=str(HOME/'user'),
                   ANDROID_SDK_HOME=str(HOME/'legacy'))
        # This instance is the interactive game window. No headless or audio-suppression flags.
        with (HOME/'player.log').open('ab') as log:
            loader=subprocess.Popen([str(launcher),'-avd',NAME,'-port','5584','-gpu','host',
                '-no-snapshot','-no-boot-anim','-memory','2560','-cores','2'],
                cwd=HOME,env=env,stdin=subprocess.DEVNULL,stdout=log,stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP|subprocess.DETACHED_PROCESS)
        deadline=time.monotonic()+125
        while state()!='device':
            require(loader.poll() in (0,None) and time.monotonic()<deadline,'启动超时，详情见 '+str(HOME/'player.log'))
            time.sleep(1)
    else:
        require(current=='device','模拟器正在启动或退出，请在开机完成后重试。')
    check_device()
    deadline=time.monotonic()+120
    while bridge('shell','getprop','sys.boot_completed')!='1':
        require(time.monotonic()<deadline,'安卓仍在启动，请稍后重试。')
        time.sleep(.8)
    check_device()
    require('package:'+APP in bridge('shell','pm','list','packages',APP).splitlines(),
            '专用模拟器内未安装风起千屿。请将交付目录里的风起千屿测试 APK 拖入模拟器安装。')
    installed = bridge('shell', 'dumpsys', 'package', APP)
    require(re.search(r'(?m)^\s*versionName=' + re.escape(RELEASE_VERSION) + r'\s*$', installed)
            and re.search(r'(?m)^\s*versionCode=32\b', installed),
            f'请先在专用模拟器中安装风起千屿 {RELEASE_VERSION} 测试包。')
    if a.check:
        print(NAME,APP,'已安装。')
        return
    def resumed():
        entries=bridge('shell','dumpsys','activity','activities')
        return any(APP+'/' in row and ('topResumedActivity=' in row or 'mResumedActivity:' in row)
                   for row in entries.splitlines())
    def running():
        pid=bridge('shell','pidof','-s',APP)
        require(not pid or pid.isdigit(),'无法确认游戏进程。')
        return pid
    if current and resumed():
        print('风起千屿已经在模拟器前台。')
        return
    # On a cold boot Android may reconfigure the screen and recreate the
    # Activity after reporting boot completion. Let the display settle.
    if not current:
        until=time.monotonic()+16
        while bridge('shell','getprop','sys.bootstat.first_boot_completed')!='1' and time.monotonic()<until:
            time.sleep(.5)
        time.sleep(9)
    resumed_task=running()
    for attempt in range(2 if not current else 1):
        check_device()
        status=bridge('shell','am','start','-W','-a','android.intent.action.MAIN',
                      '-c','android.intent.category.LAUNCHER','-n',ENTRY,timeout=45)
        require('Status: ok' in status,'启动失败。请在专用模拟器内点游戏图标。')
        deadline=time.monotonic()+50
        loaded=False
        while time.monotonic()<deadline:
            time.sleep(1)
            pid=running()
            if not pid:break
            if pid==resumed_task or 'TIDE shore Pier' in bridge('logcat','--pid='+pid,'-d','-s','Unity:I'):
                time.sleep(1)
                loaded=pid==running() and resumed()
                break
        if loaded:break
        if running() or current or attempt:break
        print('安卓开机时重新加载了界面，正在重新打开游戏。',flush=True)
        time.sleep(3)
    require(loaded,'尚未确认游戏进入画面，请查看专用模拟器窗口。')
    print('已进入风起千屿。建议选择旅程一或二，旅程三用于验收。')

if __name__=='__main__':main()
